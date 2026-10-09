#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseInvocation, serverOverrides } from './cli-args.mjs';
import { registerRuntime } from './runtime-status.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(readFileSync(process.env.T3_ORCHESTRATOR_CONFIG ?? join(root, 'config.json'), 'utf8'));
config.realCodex = process.env.CODEX_ECONOMIC_NATIVE_BIN ?? config.realCodex;
process.env.CLASSIFIER_CODEX_BIN = config.realCodex;
const args = process.argv.slice(2), invocation = parseInvocation(args);
if (!invocation.help && process.env.CLASSIFIER_ACTIVE !== '1') registerRuntime(config, 'launcher');
let child, transport;
const stop = signal => { child?.kill(signal); transport?.close(); };
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(signal));

try {
  const bypass = process.env.CLASSIFIER_ACTIVE === '1' || invocation.help;
  if (!bypass && invocation.command === 'app-server') {
    child = spawn(process.execPath, [join(root, 'proxy.mjs'), ...args], { stdio: 'inherit', env: process.env });
  } else if (!bypass && ['exec', 'review'].includes(invocation.command)) {
    const { runNativeTask } = await import('./native-cli.mjs');
    const { agentOverrides } = await import('./policy.mjs');
    child = await runNativeTask(config, args, invocation, agentOverrides(config));
  } else if (!bypass && (!invocation.command || ['resume', 'fork'].includes(invocation.command)) && !invocation.options.some(({ name }) => name === '--remote')) {
    const { openLocalTransport } = await import('./local-transport.mjs');
    transport = await openLocalTransport(serverOverrides(invocation), () => child?.kill('SIGTERM'));
    // The native TUI stays intact; every message passes through the shared router.
    child = spawn(config.realCodex, ['--remote', transport.endpoint, ...args], { stdio: 'inherit', env: process.env });
  } else {
    child = spawn(config.realCodex, args, { stdio: 'inherit', env: process.env });
  }
  child.on('error', () => { console.error('Codex Econômico: falha ao iniciar o executável nativo.'); transport?.close(); process.exitCode = 1; });
  child.on('close', (code, signal) => { transport?.close(); process.exitCode = code ?? (signal ? 130 : 1); });
} catch (error) {
  console.error(`Codex Econômico: ${error.message}`);
  stop('SIGTERM'); process.exitCode = 1;
}
