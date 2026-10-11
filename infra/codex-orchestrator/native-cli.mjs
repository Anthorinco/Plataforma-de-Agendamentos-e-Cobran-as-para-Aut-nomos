import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { routeAudited } from './router.mjs';
import { resolveMode } from './classifier/dist/mode.js';
import { parseInvocation } from './cli-args.mjs';
import { executionHeader, runtimeInstructions } from './policy.mjs';
import { promptMasterContext } from './classifier/dist/prompt-master.js';

const validModels = ['gpt-6-luna', 'gpt-6.1-sol', 'gpt-6-astra'];
const stateFile = (config, id) => join(config.stateDirectory, 'threads', `${createHash('sha256').update(id).digest('hex')}.json`);
function previousState(config, id) {
  if (!id) return;
  try {
    const state = JSON.parse(readFileSync(stateFile(config, id), 'utf8'));
    return validModels.includes(state.model) ? { model: state.model, effort: state.effort, mode: state.mode } : undefined;
  } catch (error) { if (error.code !== 'ENOENT') throw new Error('Estado de roteamento inválido.'); }
}

function remember(config, id, decision) {
  if (!id || !/^[\da-f-]{36}$/i.test(id)) return;
  const file = stateFile(config, id), temporary = `${file}.${randomUUID()}.tmp`;
  mkdirSync(join(config.stateDirectory, 'threads'), { recursive: true, mode: 0o700 });
  const { model, effort, mode, strategy, audit, maxWorkers, attempts } = decision;
  writeFileSync(temporary, JSON.stringify({ model, effort, mode, strategy, audit, maxWorkers, attempts }), { mode: 0o600 });
  renameSync(temporary, file);
  resolveMode(id, mode);
}

// Change only routing controls. Permissions, schemas, working directories and
// user configuration remain arguments of the original native CLI.
export function withRouting(args, decision, agentOptions = []) {
  const result = [], configuration = [];
  for (let i = 0, literal = false; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--') { literal = true; result.push(arg); continue; }
    if (!literal && ['--model', '-m'].includes(arg)) { i++; continue; }
    if (!literal && /^(?:--model=|-m.)/.test(arg)) continue;
    if (!literal && (arg === '-c' || arg === '--config')) {
      const value = args[++i];
      if (!/^(?:model|model_reasoning_effort|review_model|service_tier)\s*=/.test(value ?? '')) configuration.push(arg, value);
      continue;
    }
    if (!literal && /^(?:--config=|-c.)/.test(arg)) {
      const value = arg.startsWith('--config=') ? arg.slice('--config='.length) : arg.slice(2);
      if (!/^(?:model|model_reasoning_effort|review_model|service_tier)\s*=/.test(value)) configuration.push('-c', value);
      continue;
    }
    if (!literal && ['--enable', '--disable'].includes(arg)) { configuration.push(arg, args[++i]); continue; }
    if (!literal && /^(?:--enable|--disable)=/.test(arg)) { configuration.push(arg); continue; }
    result.push(arg);
  }
  const routing = ['-c', `model=${JSON.stringify(decision.model)}`, '-c', `review_model=${JSON.stringify(decision.model)}`,
    '-c', `model_reasoning_effort=${JSON.stringify(decision.effort)}`,
    '-c', `service_tier=${JSON.stringify(decision.mode === 'fast' ? 'fast' : 'default')}`];
  const invocation = parseInvocation(result);
  let index = invocation.commandIndex + 1;
  if (invocation.command === 'exec' && ['resume', 'fork', 'review'].includes(result[index])) index++;
  // Native Codex can replace parent -c values with subcommand -c values. Keep
  // the entire configuration together at the deepest execution subcommand.
  result.splice(index, 0, ...configuration, ...agentOptions, ...routing);
  return result;
}

export async function runNativeTask(config, args, invocation, agentOptions) {
  let positions = [...invocation.positionals];
  let sessionId;
  if (invocation.command === 'exec' && ['resume', 'fork', 'review'].includes(positions[0]?.value)) {
    const nested = positions.shift().value;
    if (['resume', 'fork'].includes(nested) && !invocation.options.some(({ name }) => name === '--last')) sessionId = positions.shift()?.value;
  }
  const promptArg = positions[0];
  let stdin;
  if (!process.stdin.isTTY) { stdin = ''; for await (const chunk of process.stdin) stdin += chunk; }
  const prompt = promptArg && promptArg.value !== '-' ? promptArg.value : stdin;
  const task = prompt?.trim() || (invocation.command === 'review' || invocation.positionals[0]?.value === 'review'
    ? 'Revise as alterações de código solicitadas.' : 'Continue a tarefa anterior.');
  const model = invocation.options.findLast(({ name }) => name === '--model')?.value;
  const effortFlag = invocation.options.filter(({ name }) => name === '--config')
    .map(({ value }) => value?.match(/^model_reasoning_effort\s*=\s*["']?([^"'\s]+)["']?$/)?.[1]).filter(Boolean).at(-1);
  const prefix = `${model ? `/model ${model} ` : ''}${effortFlag ? `/effort ${effortFlag} ` : ''}`;
  const decision = await routeAudited(prefix + task, {
    sessionId: sessionId && /^[\da-f-]{36}$/i.test(sessionId) ? sessionId : undefined,
    previous: previousState(config, sessionId),
    hasAttachments: invocation.options.some(({ name }) => name === '--image'),
    contextoAdicional: promptArg?.value !== '-' && stdin?.trim() ? stdin : undefined,
  });
  const brief = promptMasterContext(decision.executionBrief, 'Codex');
  const preparation = brief ? `\n<t3_prompt_master>\n${brief}\n</t3_prompt_master>` : '';
  const runtime = `\n<codex_economic_runtime>\n${runtimeInstructions(decision)}\n</codex_economic_runtime>${preparation}`;
  const executableArgs = [...args];
  if (promptArg && promptArg.value !== '-') executableArgs[promptArg.index] += runtime;
  else if (invocation.command === 'exec') stdin = (stdin ?? task) + runtime;
  const routedArgs = withRouting(executableArgs, decision, agentOptions);
  // Keep JSON output/schema responses untouched; print status before native output.
  console.error(executionHeader(decision));
  const child = spawn(config.realCodex, routedArgs, {
    env: { ...process.env, T3_ECONOMIC_ROUTING_ACTIVE: '1' }, stdio: [stdin === undefined ? 'inherit' : 'pipe', 'pipe', 'pipe'],
  });
  if (stdin !== undefined) child.stdin.end(stdin);
  const observe = (stream, target) => {
    let remainder = '';
    stream.on('data', chunk => {
      target.write(chunk);
      remainder = (remainder + chunk.toString()).slice(-64000);
      let end;
      while ((end = remainder.indexOf('\n')) >= 0) {
        const line = remainder.slice(0, end); remainder = remainder.slice(end + 1);
        let id = line.match(/session id:\s*([\da-f-]{36})/i)?.[1];
        try { const event = JSON.parse(line); if (event.type === 'thread.started') id = event.thread_id; } catch { /* Human output remains untouched. */ }
        if (id) remember(config, id, decision);
      }
    });
  };
  observe(child.stdout, process.stdout); observe(child.stderr, process.stderr);
  return child;
}
