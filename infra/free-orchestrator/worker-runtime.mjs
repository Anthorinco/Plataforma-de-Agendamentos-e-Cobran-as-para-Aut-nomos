import { assertWorkerAuthorization } from './execution-policy.mjs';
import { freeEnvironment, nativeOverrides } from './connection.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, closeSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { readConfig } from './executor.mjs';
import { TaskStore, canonicalPaths, processIdentity } from './task-store.mjs';

const MAX_RESULT = 262_144, MAX_LOG = 4 * 1024 * 1024;
const schema = { type: 'object', additionalProperties: false, required: ['summary', 'patches', 'evidence', 'limitations'],
  properties: { summary: { type: 'string', maxLength: 32_000 }, patches: { type: 'array', maxItems: 256,
    items: { type: 'object', additionalProperties: false, required: ['path', 'diff'],
      properties: { path: { type: 'string', maxLength: 4096 }, diff: { type: 'string', maxLength: MAX_RESULT } } } },
  evidence: { type: 'array', maxItems: 64, items: { type: 'string', maxLength: 8000 } },
  limitations: { type: 'array', maxItems: 64, items: { type: 'string', maxLength: 8000 } } } };
function check(value, reason) { if (!value) throw new Error(reason); }
function disabledMcp(config, cwd) {
  let names = config.workerDisabledMcpServers;
  {
    const files = [join(config.codexHome, 'config.toml')];
    for (let path = cwd;; path = dirname(path)) {
      // The real ~/.codex is a separate harness home, not project config.
      // Do not recreate its MCP names as phantom disabled servers in FCC.
      if (path === homedir()) break;
      files.push(join(path, '.codex', 'config.toml')); if (dirname(path) === path) break;
    }
    const parsed = spawnSync('python3', ['-c',
      'import sys,json,tomllib,pathlib\nnames=set()\ndef visit(x):\n if isinstance(x,dict):\n  names.update(x.get("mcp_servers",{}))\n  for v in x.values(): visit(v)\nfor f in json.loads(sys.stdin.read()):\n p=pathlib.Path(f)\n if p.exists(): visit(tomllib.loads(p.read_text()))\nprint(json.dumps(sorted(names)))'],
      { input: JSON.stringify(files), encoding: 'utf8', timeout: 3000, maxBuffer: MAX_RESULT });
    check(!parsed.error && parsed.status === 0, 'Unable to enumerate configured MCP servers');
    names = [...new Set([...(Array.isArray(names) ? names : []), ...JSON.parse(parsed.stdout)])];
  }
  // Native -c keys are dotted paths; fail closed for names that cannot be overridden safely.
  check(names.length <= 256 && names.every(name => typeof name === 'string' && /^[A-Za-z0-9_-]{1,256}$/.test(name)),
    'Invalid disabled MCP server catalog');
  // Codex validates transport even when disabled. Do not create phantom servers.
  return [...new Set(names)].flatMap(name => ['-c', `mcp_servers.${name}.enabled=false`]);
}
function validateResult(value, task) {
  check(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).sort().join(',') === 'evidence,limitations,patches,summary', 'Invalid structured result');
  check(typeof value.summary === 'string' && value.summary.length <= 32_000, 'Invalid result summary');
  for (const key of ['evidence', 'limitations']) check(Array.isArray(value[key]) && value[key].length <= 64 &&
    value[key].every(item => typeof item === 'string' && item.length <= 8000), 'Invalid result evidence or limitations');
  check(Array.isArray(value.patches) && value.patches.length <= 256 && (task.allowedPaths.length || !value.patches.length),
    'Patches violate read-only proposal contract');
  for (const patch of value.patches) {
    check(patch && Object.keys(patch).sort().join(',') === 'diff,path' && typeof patch.path === 'string' &&
      typeof patch.diff === 'string' && patch.diff.length <= MAX_RESULT && !isAbsolute(patch.path) &&
      !/^(?:[A-Za-z]:|\\)/.test(patch.path), 'Invalid patch proposal');
    let target;
    try { [target] = canonicalPaths(task.cwd, [patch.path]); } catch { throw new Error('Patch path escapes proposal contract'); }
    check(task.allowedPaths.some(root => {
      const rel = relative(root, target); return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`));
    }), 'Patch path outside allowedPaths');
  }
  return value; // Diff text is never applied by this process.
}
function fastSupport(model) {
  const flags = ['supportsFastMode', 'supportsFast', 'supportFast'].map(key => model[key]);
  if (flags.includes(false)) return false;
  const tiers = [model.additionalSpeedTiers, model.serviceTiers, model.supportedServiceTiers].filter(Array.isArray);
  if (tiers.some(items => items.some(item => ['fast', 'priority'].includes(typeof item === 'string' ? item : item?.id ?? item?.serviceTier)))) return true;
  if (flags.includes(true)) return true;
  return tiers.length ? false : null;
}
function versionOf(result) {
  const text = result?.serverInfo?.version ?? result?.version ?? result?.userAgent;
  return typeof text === 'string' ? text.match(/\b\d+\.\d+\.\d+(?:[-+][\w.-]+)?\b/)?.[0] ?? null : null;
}

async function run(taskId, token, jobId, configFile) {
  const config = readConfig(configFile), store = new TaskStore(config);
  let active, stopped = false, stopReason, timer, heartbeat, logBytes = 0;
  const owned = new Map();
  function rememberGroup(child) {
    if (process.platform !== 'linux' || !child?.pid) return;
    for (const name of readdirSync('/proc')) {
      if (!/^\d+$/.test(name)) continue;
      try {
        const stat = readFileSync(`/proc/${name}/stat`, 'utf8');
        const fields = stat.slice(stat.lastIndexOf(')') + 2).trim().split(/\s+/);
        if (Number(fields[2]) === child.pid) { const identity = processIdentity(Number(name)); if (identity) owned.set(Number(name), identity); }
      } catch { /* Process may exit during enumeration. */ }
    }
  }
  const controllers = new Set();
  function killChild(signal = 'SIGTERM') {
    if (!active || active.exitCode !== null || active.signalCode !== null || !active.pid) return;
    rememberGroup(active);
    try { if (process.platform === 'win32') active.kill(signal); else process.kill(-active.pid, signal); }
    catch (error) { if (error.code !== 'ESRCH') active.kill(signal); }
  }
  function stop(reason) {
    if (stopped) return;
    stopped = true; stopReason = reason; for (const fail of controllers) fail(new Error(reason)); killChild();
    timer = setTimeout(() => { killChild('SIGKILL'); for (const [pid, identity] of owned) { try { if (processIdentity(pid) === identity) process.kill(pid, 'SIGKILL'); } catch { /* Already stopped. */ } } }, 2000);
  }
  const onSignal = () => stop('Worker cancelled by signal');
  process.on('SIGTERM', onSignal); process.on('SIGINT', onSignal);
  const deadline = setTimeout(() => stop('Worker exceeded ten minute deadline'), 600_000);
  function launch(args) {
    check(!stopped, 'Worker cancelled');
    active = spawn(config.realCodex, [...args, ...nativeOverrides(config)], { cwd: task.cwd, detached: process.platform !== 'win32',
      stdio: ['pipe', 'pipe', 'pipe'], env: freeEnvironment(config) });
    active.stdin.on('error', () => {});
    const child = active;
    child.closed = new Promise(ok => child.once('close', (code, signal) => { if (active === child) active = null; ok({ code, signal }); }));
    child.on('error', () => {});
    return child;
  }
  function log(chunk) {
    const remaining = MAX_LOG - logBytes;
    if (remaining > 0) { const part = chunk.subarray(0, remaining); logBytes += part.length; process.stdout.write(part); }
    if (chunk.length > remaining) stop('Native output exceeded four megabyte limit');
  }
  // Bound each JSON line before parsing; never retain prompt/tool transcripts in receipts.
  function lines(stream, callback) {
    let buffer = Buffer.alloc(0);
    stream.on('data', chunk => {
      log(chunk); buffer = Buffer.concat([buffer, chunk]);
      let index;
      while ((index = buffer.indexOf(10)) >= 0) {
        const line = buffer.subarray(0, index); buffer = buffer.subarray(index + 1);
        if (line.length > MAX_LOG) { stop('Native JSON line exceeded limit'); return; }
        try { callback(JSON.parse(line.toString('utf8'))); } catch { /* Non-JSON diagnostics stay private. */ }
      }
      if (buffer.length > MAX_LOG) { buffer = Buffer.alloc(0); stop('Native JSON line exceeded limit'); }
    });
  }
  let task;
  try {
    const attachmentDeadline = Date.now() + 5000;
    for (;;) {
      task = store._task(taskId);
      check(task.jobId === jobId && task.status === 'running' && task.token === token && task.leaseUntil > Date.now(), 'Stale worker claim');
      if (task.workerPid !== null) {
        check(task.workerPid === process.pid && task.workerIdentity === processIdentity(process.pid), 'Worker attachment identity mismatch'); break;
      }
      check(!stopped && Date.now() < attachmentDeadline, 'Worker PID attachment timed out'); await delay(50);
    }
    assertWorkerAuthorization(task, store._job(jobId).scope);
    const MODEL = task.requested.model, fast = task.requested.mode === 'fast';
    const tier = fast ? 'fast' : 'default';
    task = Object.freeze({ ...task, cwd: store._job(jobId).cwd }); // Ownership is never refreshed from another claim.
    heartbeat = setInterval(() => { try { store.heartbeat(taskId, token); } catch { stop('Worker claim lost'); } }, 10_000);
    check(typeof config.realCodex === 'string' && isAbsolute(config.realCodex), 'Native Codex binary must be an absolute path');
    let binary;
    try { binary = realpathSync(config.realCodex); } catch { throw new Error('Native Codex binary unavailable'); }
    const header = Buffer.alloc(4), binaryFd = openSync(binary, 'r');
    try { check(readSync(binaryFd, header, 0, 4, 0) === 4, 'Configured backend is not a native binary'); }
    finally { closeSync(binaryFd); }
    check(header.equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46])) || header.subarray(0, 2).equals(Buffer.from('MZ')) ||
      [0xfeedface, 0xfeedfacf, 0xcafebabe, 0xcefaedfe, 0xcffaedfe].includes(header.readUInt32BE(0)), 'Configured backend is not a native binary');
    config.realCodex = binary;
    const overrides = [...disabledMcp(config, task.cwd),
      '-c', 'mcp_servers.freeOrchestrator.command="/usr/bin/false"',
      '-c', 'features.multi_agent=false'];
    const receipt = { requested: { model: MODEL, effort: task.requested.effort, mode: task.requested.mode, tier },
      accepted: { model: null, effort: null, tier: null }, backendVersion: null,
      fastCapability: 'unconfirmed', requestAcceptance: null, billingTierConfirmed: false, usage: {} };
    const preflight = launch(['app-server', '--listen', 'stdio://', ...overrides]);
    preflight.stderr.on('data', log);
    let catalogTimer;
    try {
      await new Promise((ok, fail) => {
        controllers.add(fail); const cursors = new Set(); let initialized = false;
        catalogTimer = setTimeout(() => fail(new Error('Native model catalog timed out')), 15_000);
        const send = message => preflight.stdin.write(JSON.stringify(message) + '\n');
        preflight.once('error', () => fail(new Error('Native app-server spawn failed')));
        preflight.once('close', () => fail(new Error('Native model catalog unavailable')));
        lines(preflight.stdout, message => {
          if (message.id === 1 && !initialized) {
            if (message.error) { fail(new Error('Native initialize rejected')); return; }
            initialized = true; receipt.backendVersion = versionOf(message.result);
            send({ method: 'initialized', params: {} });
            send({ id: 2, method: 'model/list', params: { includeHidden: false } });
          } else if (message.id === 2) {
            if (message.error || !Array.isArray(message.result?.data)) { fail(new Error('Native model catalog unavailable')); return; }
            const model = message.result.data.find(item => item.model === MODEL || item.id === MODEL);
            if (model) {
              const supported = fastSupport(model);
              receipt.fastCapability = supported === null ? 'unconfirmed' : supported ? 'catalog-supported' : 'unsupported';
              if (fast && supported !== true) { fail(new Error('Worker fast capability unsupported or unconfirmed')); return; }
              if (Array.isArray(model.supportedReasoningEfforts) && !model.supportedReasoningEfforts.some(item =>
                (typeof item === 'string' ? item : item.reasoningEffort) === task.requested.effort)) {
                fail(new Error('Worker requested effort unsupported')); return;
              }
              ok(); return;
            }
            const cursor = message.result.nextCursor;
            if (!cursor || cursors.has(cursor) || cursors.size >= 16) { fail(new Error('Worker model unavailable; no fallback')); return; }
            cursors.add(cursor); send({ id: 2, method: 'model/list', params: { includeHidden: false, cursor } });
          }
        });
        send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'managed-fcc-worker', version: '1.0.0' },
          capabilities: { experimentalApi: true } } });
      });
    } finally {
      clearTimeout(catalogTimer); controllers.clear(); killChild();
      const force = setTimeout(() => killChild('SIGKILL'), 2000); await preflight.closed; clearTimeout(force);
    }
    check(!stopped, 'Worker cancelled');
    // configFile is optional for directly started workers as well as readConfig().
    const privateDirectory = join(realpathSync(config.stateDirectory), 'workers', `${task.id}-${task.attempts}`);
    mkdirSync(privateDirectory, { recursive: true, mode: 0o700 }); chmodSync(privateDirectory, 0o700);
    const schemaFile = join(privateDirectory, 'schema.json'), resultFile = join(privateDirectory, 'result.json');
    writeFileSync(schemaFile, JSON.stringify(schema), { mode: 0o600, flag: 'wx' });
    writeFileSync(resultFile, '', { mode: 0o600, flag: 'wx' });
    assertWorkerAuthorization(task, store._job(jobId).scope);
    const child = launch(['exec', '--json', '--model', MODEL, '-c', `model_reasoning_effort=${JSON.stringify(task.requested.effort)}`,
      '-c', `service_tier=${JSON.stringify(tier)}`, ...overrides, '--sandbox', 'read-only', '--ephemeral', '--cd', task.cwd,
      '--output-schema', schemaFile, '--output-last-message', resultFile, '-']);
    child.stderr.on('data', log);
    let turnFailed = false, mismatch = false, executionError;
    lines(child.stdout, event => {
      if (event.type === 'thread.started' && typeof event.thread_id === 'string' && /^[\w-]{1,128}$/.test(event.thread_id)) receipt.threadId = event.thread_id;
      if (['turn.failed', 'error'].includes(event.type)) {
        turnFailed = true;
        const message = String(event.message ?? event.error?.message ?? '');
        if (/usage limit|quota|insufficient_quota|credits|rate.?limit|429/i.test(message)) executionError = 'Worker quota or rate limit reached; no fallback applied';
        else if (/unauthorized|authentication|401|not logged in/i.test(message)) executionError = 'Native FCC authentication unavailable; configure its provider in FCC';
        else if (/model_not_found|model.*(?:unavailable|not supported)/i.test(message)) executionError = 'Worker model unavailable; no fallback applied';
      }
      if (event.type === 'turn.completed') {
        for (const key of ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens', 'reasoning_output_tokens']) {
          const value = event.usage?.[key]; if (Number.isSafeInteger(value) && value >= 0 && value <= 1e12) receipt.usage[key] = value;
        }
      }
      // Only explicit native metadata proves these values; requested flags never do.
      if (['thread.started', 'turn.started', 'turn.completed'].includes(event.type)) {
        if (typeof event.model === 'string' && event.model !== MODEL) mismatch = true;
        if (typeof event.reasoning_effort === 'string' && event.reasoning_effort !== task.requested.effort) mismatch = true;
        if (typeof event.service_tier === 'string' && !(fast ? ['fast', 'priority'] : ['default']).includes(event.service_tier)) mismatch = true;
        if (event.model === MODEL) receipt.accepted.model = MODEL;
        if (event.reasoning_effort === task.requested.effort) receipt.accepted.effort = event.reasoning_effort;
        if (['fast', 'priority', 'default'].includes(event.service_tier)) receipt.accepted.tier = event.service_tier;
      }
    });
    child.stdin.end(`You are a managed Free Claude Code worker. Use the FCC runtime selection, never invoke a GPT classifier or model. Produce a proposal only. Never write project files, delegate, or contact external services.\n` +
      `The native sandbox is read-only. allowedPaths restricts proposed patches and reservations, not filesystem reads; you can read other cwd files.\n` +
      `The parent applies patches with its own tools and supplies integration evidence before acceptance. Return only the output-schema object.\n` +
      JSON.stringify({ objective: store._job(jobId).objective, prompt: task.prompt, context: task.context,
        allowedPaths: task.allowedPaths.map(path => relative(task.cwd, path)), acceptance: task.acceptance }));
    const exit = await child.closed;
    check(!stopped && exit.code === 0 && !turnFailed, stopReason ?? executionError ?? 'Native worker execution failed or cancelled');
    check(!mismatch, 'Native metadata conflicts with requested worker model, effort or tier');
    check(statSync(resultFile).size <= MAX_RESULT, 'Structured result exceeds 256KB');
    let result;
    try { result = JSON.parse(readFileSync(resultFile, 'utf8')); } catch { throw new Error('Native structured result is invalid JSON'); }
    result = validateResult(result, task);
    check(Buffer.byteLength(JSON.stringify(result)) <= MAX_RESULT, 'Structured result exceeds 256KB');
    receipt.requestAcceptance = { catalogSupportsFast: receipt.fastCapability === 'catalog-supported', requestedTier: tier, nativeExitSuccess: true, actualBillingTier: 'unconfirmed' };
    store.complete(taskId, token, { result, receipt }); // Review is mandatory; no automatic acceptance.
  } catch (error) {
    // Only our bounded diagnostics are persisted; OS/native errors can contain secrets or prompts.
    const safe = /^(Worker |Native |Configured backend |Unable to enumerate |Invalid |Patches |Patch |Structured result |Stale worker)/.test(error.message);
    try { store.fail(taskId, token, { message: safe ? error.message.slice(0, 1000) : 'Managed worker failed',
      status: stopped ? 'interrupted' : 'failed' }); } catch { /* Cancellation or stale immutable ownership. */ }
    process.exitCode = 1;
  } finally {
    clearInterval(heartbeat); clearTimeout(deadline); killChild();
    if (active) { const child = active, force = setTimeout(() => killChild('SIGKILL'), 2000); await child.closed; clearTimeout(force); }
    for (const [pid, identity] of owned) { try { if (processIdentity(pid) === identity) process.kill(pid, 'SIGKILL'); } catch { /* Already stopped. */ } }
    clearTimeout(timer); process.removeListener('SIGTERM', onSignal); process.removeListener('SIGINT', onSignal); store.close();
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(...process.argv.slice(2)).catch(() => { process.exitCode = 1; });
}
