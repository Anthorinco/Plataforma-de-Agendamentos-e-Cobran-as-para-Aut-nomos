#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync, appendFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { route, routeAudited, parseControls } from './router.mjs';
import { resolveMode } from './mode.mjs';
import { parseInvocation } from './cli-args.mjs';
import { runtimeInstructions, executionHeader, agentOverrides } from './policy.mjs';
import { registerRuntime } from './runtime-status.mjs';
import { MODELS as CODEX_MODELS, EFFORTS as REASONING_EFFORTS, NEMOTRON } from './models.mjs';
import { promptMasterContext } from './prompt-master.mjs';
import { freeEnvironment, nativeOverrides } from './connection.mjs';

const directory = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(readFileSync(process.env.T3_ORCHESTRATOR_CONFIG ?? join(directory, 'config.json'), 'utf8'));
config.configFile = process.env.T3_ORCHESTRATOR_CONFIG ?? join(directory, 'config.json');
registerRuntime(config, process.env.CODEX_ECONOMIC_EDITOR ? 'editor' : 'app-server');
const args = process.argv.slice(2);
const inFlightAudits = new Set();
const hash = id => createHash('sha256').update(id).digest('hex');
const statePath = id => join(config.stateDirectory, 'threads', `${hash(id)}.json`);
mkdirSync(join(config.stateDirectory, 'threads'), { recursive: true, mode: 0o700 });

function readState(id) {
  try {
    const value = JSON.parse(readFileSync(statePath(id), 'utf8'));
    // Native title threads can start with a legacy model outside this policy.
    // That bootstrap configuration is not a previous economic routing decision.
    if (value?.source === 'thread' && !validBootstrap(value)) return undefined;
    return value;
  }
  catch (error) { if (error.code === 'ENOENT') return undefined; throw new Error('Estado de roteamento inválido; restaure o arquivo antes de continuar.'); }
}
function validBootstrap(value) {
  return CODEX_MODELS.includes(value.model) && REASONING_EFFORTS.includes(value.effort) &&
    ['normal', 'fast'].includes(value.mode);
}
function decisionSummary(value) {
  const fields = ['model', 'effort', 'mode', 'executingMode', 'source', 'strategy', 'maxWorkers', 'attempts', 'orchestration', 'confidence', 'score', 'audit', 'profile', 'worker'];
  return Object.fromEntries(fields.filter(key => value[key] !== undefined).map(key => [key, value[key]]));
}
function saveState(id, value) {
  const file = statePath(id), temporary = `${file}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(decisionSummary(value)), { mode: 0o600 });
  renameSync(temporary, file);
}
function audit(event, id, value = {}) {
  // Somente decisões e contadores; nunca prompts, credenciais ou caminhos do projeto.
  const file = join(config.stateDirectory, 'events.jsonl');
  if (existsSync(file) && statSync(file).size > 4 * 1024 * 1024) renameSync(file, `${file}.previous`);
  appendFileSync(file, JSON.stringify({
    time: new Date().toISOString(), event, thread: id ? hash(id) : null,
    ...['selected', 'accepted'].includes(event) ? decisionSummary(value) : value,
  }) + '\n', { mode: 0o600 });
}



if (args[0] === 'route') {
  process.stdout.write(JSON.stringify(await routeAudited(args.slice(1).join(' ')), null, 2) + '\n');
  process.exit(0);
}
const invocation = parseInvocation(args);
const isServer = invocation.command === 'app-server' && !invocation.help &&
  !invocation.positionals.some(arg => ['generate-ts', 'generate-json-schema', 'daemon', 'proxy'].includes(arg.value));
const listen = invocation.options.findLast(option => option.name === '--listen')?.value;
if (isServer && listen && listen !== 'stdio://') {
  console.error('Free Claude Code: este endpoint usa o transporte stdio. Use o launcher para o terminal interativo.');
  process.exit(1);
}
const launchArgs = [...args, ...(isServer ? agentOverrides(config) : []), ...nativeOverrides(config)];
const child = spawn(config.realCodex, launchArgs, { stdio: isServer ? ['pipe', 'pipe', 'inherit'] : 'inherit', env: freeEnvironment(config) });
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { inFlightAudits.forEach(controller => controller.abort()); child.kill(signal); });
child.on('error', () => { console.error('T3 Orchestrator: não foi possível iniciar o Codex configurado.'); process.exitCode = 1; });
child.on('close', code => { process.stdout.write('', () => process.exit(code ?? 1)); });

if (isServer) {
  const pending = new Map(), active = new Map(), decisions = new Map(), executing = new Map();
  const announced = new Map();
  let optOutNotifications = new Set();
  let experimental = false, catalog, catalogComplete = false;
  const internalId = `t3-economy-${randomUUID()}`;
  let finishCatalog;
  const catalogReady = new Promise(resolve => { finishCatalog = resolve; });
  let catalogTimer, catalogStarted = false;
  const catalogCursors = new Set();
  const send = message => child.stdin.write(JSON.stringify(message) + '\n');
  const emit = message => process.stdout.write(JSON.stringify(message) + '\n');
  const announce = (threadId, turnId) => {
    const decision = decisions.get(threadId);
    if (!decision || !turnId || announced.get(threadId) === turnId) return;
    announced.set(threadId, turnId);
    const item = {
      type: 'agentMessage', id: `fcc-notice-${randomUUID()}`,
      text: executionHeader(decision), phase: 'commentary',
    };
    const notifications = [
      { method: 'item/started', params: { threadId, turnId, item: { ...item, text: '' } } },
      { method: 'item/agentMessage/delta', params: { threadId, turnId, itemId: item.id, delta: item.text } },
      { method: 'item/completed', params: { threadId, turnId, item } },
    ];
    // A runtime status precedes model output; stdout remains valid JSON-RPC.
    for (const message of notifications) {
      if (!optOutNotifications.has(message.method)) emit(message);
    }
    audit('notice', threadId, { strategy: decision.strategy ?? 'active-turn' });
  };
  const startCatalog = () => {
    if (catalogStarted) return;
    catalogStarted = true;
    catalogTimer = setTimeout(() => finishCatalog(false), 10000);
    catalogTimer.unref();
    send({ id: internalId, method: 'model/list', params: { includeHidden: false } });
  };
  child.stdin.on('error', () => { process.exitCode = 1; });
  process.stdout.on('error', () => child.kill('SIGTERM'));

  const output = createInterface({ input: child.stdout });
  output.on('line', line => {
    let message;
    try { message = JSON.parse(line); }
    catch { process.stdout.write(line + '\n'); return; }
    if (message.id === internalId) {
      if (!Array.isArray(message.result?.data)) { clearTimeout(catalogTimer); finishCatalog(false); return; }
      catalog = [...catalog ?? [], ...message.result.data];
      const cursor = message.result.nextCursor;
      if (cursor && !catalogCursors.has(cursor) && catalogCursors.size < 16) {
        catalogCursors.add(cursor);
        send({ id: internalId, method: 'model/list', params: { includeHidden: false, cursor } });
        return;
      }
      if (cursor) { catalog = undefined; clearTimeout(catalogTimer); finishCatalog(false); return; }
      clearTimeout(catalogTimer);
      catalogComplete = true;
      finishCatalog(Array.isArray(catalog));
      return;
    }
    const request = ('result' in message || 'error' in message) ? pending.get(message.id) : undefined;
    if (request) {
      pending.delete(message.id);
      if (!message.error && ['thread/start', 'thread/resume', 'thread/fork'].includes(request.method)) {
        const result = message.result, id = result?.thread?.id;
        const bootstrap = {
          model: result.model, effort: result.reasoningEffort ?? 'high', mode: 'normal',
          reason: 'Configuração confirmada na abertura do thread.', source: 'thread',
        };
        if (id && validBootstrap(bootstrap) && !readState(id)) saveState(id, bootstrap);
        if (id && result.thread.status?.type === 'active') {
          active.set(id, { turnId: result.thread.turns?.at(-1)?.id });
          executing.set(id, { model: result.model, effort: result.reasoningEffort ?? 'high',
            mode: result.serviceTier && result.serviceTier !== 'default' ? 'fast' : 'normal' });
        }
      }
      if (request.decision) {
        if (message.error) {
          if (active.get(request.threadId)?.requestId === message.id) {
            active.delete(request.threadId); executing.delete(request.threadId);
          }
          if (decisions.get(request.threadId) === request.decision) {
            if (request.previous) decisions.set(request.threadId, request.previous);
            else decisions.delete(request.threadId);
          }
          audit('rejected', request.threadId, { code: message.error.code });
        } else {
          saveState(request.threadId, request.decision);
          audit('accepted', request.threadId, request.decision);
        }
      }
    }
    if (message.method === 'turn/started') {
      active.set(message.params.threadId, { ...active.get(message.params.threadId), turnId: message.params.turn.id });
    }
    if (message.method === 'turn/completed') {
      const current = active.get(message.params.threadId);
      if (!current?.turnId || current.turnId === message.params.turn.id) {
        active.delete(message.params.threadId); executing.delete(message.params.threadId);
        announced.delete(message.params.threadId);
      }
      audit('completed', message.params.threadId, { status: message.params.turn.status });
    }
    if (message.method === 'thread/tokenUsage/updated') {
      const total = message.params?.tokenUsage?.total;
      if (total) audit('usage', message.params.threadId, { tokens: total });
    }
    if (message.method === 'thread/settings/updated' && message.params.threadSettings) {
      const settings = message.params.threadSettings;
      audit('confirmed', message.params.threadId, {
        model: settings.model, effort: settings.effort, serviceTier: settings.serviceTier,
      });
    }
    emit(message);
    if (message.method === 'turn/started') {
      announce(message.params.threadId, message.params.turn.id);
    }
    // VS Code sends initialize but omits the initialized notification.
    // The successful response is enough to start this internal request.
    if (request?.method === 'initialize' && !message.error) startCatalog();
  });

  async function forward(line, signal) {
    signal?.throwIfAborted();
    let message;
    try { message = JSON.parse(line); } catch { child.stdin.write(line + '\n'); return; }
    const p = message.params;
    if (message.method === 'initialize') {
      optOutNotifications = new Set(p.capabilities?.optOutNotificationMethods ?? []);
      p.capabilities ??= {};
      p.capabilities.experimentalApi = true;
      experimental = true;
    }
    if (message.method === 'initialized') {
      send(message);
      startCatalog();
      return;
    }
    if (['thread/start', 'thread/resume', 'thread/fork'].includes(message.method)) {
      if (p.model && !CODEX_MODELS.includes(p.model)) {
        emit({ id: message.id, error: { code: -32602, message: 'Free Claude Code: modelo fora do catálogo FCC; GPT bloqueado.' } });
        return;
      }
      if (message.method === 'thread/start') p.model ??= NEMOTRON;
      pending.set(message.id, { method: message.method });
    }
    if (message.method === 'initialize') pending.set(message.id, { method: message.method });
    if (message.method !== 'turn/start' || !p?.threadId || !Array.isArray(p.input) || p.input.length === 0) {
      send(message); return;
    }
    try {
      const prompt = p.input.filter(item => item.type === 'text').map(item => item.text).join('\n');
      // Steering an active turn skips the auditor, but explicit mode controls must
      // still persist/revoke permission for subsequent turns and queued workers.
      const requestedMode = resolveMode(p.threadId, parseControls(prompt).mode);
      const previous = decisions.get(p.threadId) ?? readState(p.threadId);
      const requested = route(prompt || 'Analise o anexo enviado.', {
        previous, mode: requestedMode, hasAttachments: p.input.some(item => ['image', 'localImage'].includes(item.type)),
      });
      // turn/start pode encaminhar instruções para um turno em andamento. O modelo
      // desse turno não pode ser trocado; comandos de modo valem para o próximo.
      const running = executing.get(p.threadId) ?? previous;
      const decision = active.has(p.threadId) && running
        ? { ...running, mode: requested.mode, executingMode: running.mode,
          source: 'active-turn', reason: 'Modelo e esforço preservados enquanto o turno está em execução; modo solicitado vale para o próximo turno.' }
        : await routeAudited(prompt || 'Analise o anexo enviado.', {
          previous, hasAttachments: p.input.some(item => ['image', 'localImage'].includes(item.type)),
          sessionId: p.threadId, signal,
        });
      signal?.throwIfAborted();
      if (!catalogComplete && !await catalogReady) throw new Error('Catálogo do Codex indisponível; nenhuma tarefa foi enviada.');
      const model = catalog.find(item => item.model === decision.model || item.id === decision.model);
      if (!model) throw new Error(`Modelo ${decision.model} indisponível; nenhum fallback aplicado.`);
      if (!model.supportedReasoningEfforts.some(item => item.reasoningEffort === decision.effort)) {
        throw new Error(`Esforço ${decision.effort} não suportado por ${decision.model}.`);
      }
      const supportsFast = model.additionalSpeedTiers?.includes('fast') || model.serviceTiers?.some(tier => ['fast', 'priority'].includes(tier.id));
      if (decision.mode === 'fast' && !supportsFast) throw new Error(`Modo fast não suportado por ${decision.model}.`);
      p.model = decision.model;
      p.effort = decision.effort;
      p.serviceTier = decision.mode === 'fast' ? 'fast' : 'default';
      p.serviceTierForTurn = p.serviceTier;
      if (p.collaborationMode?.settings) {
        p.collaborationMode.settings.model = decision.model;
        p.collaborationMode.settings.reasoning_effort = decision.effort;
      }
      if (experimental) {
        p.additionalContext ??= {};
        delete p.additionalContext.t3_economic_orchestrator;
        p.additionalContext.t3_free_orchestrator = { kind: 'application', value:
          runtimeInstructions(decision) };
        // Never replay a previous turn's brief while steering an active turn.
        const brief = decision.source === 'active-turn' ? undefined
          : promptMasterContext(decision.executionBrief, 'Free Claude Code');
        if (brief) p.additionalContext.t3_prompt_master = { kind: 'application', value: brief };
        else delete p.additionalContext.t3_prompt_master;
        const runtime = p.additionalContext.t3_code_runtime;
        if (runtime?.value) runtime.value = runtime.value.replace(/<runtime_info>[\s\S]*?<\/runtime_info>/,
          `<runtime_info>You are running in T3 Code through the Codex harness, as ${decision.model} with ${decision.effort} reasoning effort. Requested mode: ${decision.mode}. Images and videos can use Markdown absolute paths.</runtime_info>`);
      }
      decisions.set(p.threadId, decision);
      if (!active.has(p.threadId)) {
        active.set(p.threadId, { requestId: message.id });
        executing.set(p.threadId, decision);
      }
      pending.set(message.id, { method: message.method, threadId: p.threadId, decision, previous });
      audit('selected', p.threadId, decision);
      send(message);
    } catch (error) {
      emit({ id: message.id, error: { code: -32602, message: `T3 Orchestrator: ${error.message}` } });
      audit('blocked', p.threadId, { code: -32602 });
    }
  }
  // Audit waits must not hold protocol traffic such as interrupts and approvals.
  // Only starts for the same thread are ordered; cancellation reaches the auditor.
  const queues = new Map();
  const input = createInterface({ input: process.stdin });
  const transportFailure = () => {
    console.error('T3 Orchestrator: falha no transporte; encerrando sem reenviar a tarefa.');
    inFlightAudits.forEach(controller => controller.abort());
    child.kill('SIGTERM');
  };
  input.on('line', line => {
    let message;
    try { message = JSON.parse(line); } catch { void forward(line).catch(transportFailure); return; }
    const id = message.params?.threadId;
    if (message.method === 'turn/interrupt' && id) {
      for (const controller of inFlightAudits) if (controller.threadId === id) controller.abort();
    }
    if (message.method !== 'turn/start' || !id) {
      void forward(line).catch(transportFailure);
      return;
    }
    const controller = new AbortController();
    controller.threadId = id;
    inFlightAudits.add(controller);
    const queued = (queues.get(id) ?? Promise.resolve()).then(() => forward(line, controller.signal))
      .catch(error => {
        if (controller.signal.aborted) emit({ id: message.id, error: { code: -32602, message: 'T3 Orchestrator: auditoria cancelada; tarefa não enviada.' } });
        else transportFailure(error);
      }).finally(() => {
        inFlightAudits.delete(controller);
        if (queues.get(id) === queued) queues.delete(id);
      });
    queues.set(id, queued);
  });
  input.on('close', () => { void Promise.allSettled([...queues.values()]).then(() => child.stdin.end()); });
  child.on('close', () => {
    clearTimeout(catalogTimer);
    finishCatalog(false);
    inFlightAudits.forEach(controller => controller.abort());
  });
}
