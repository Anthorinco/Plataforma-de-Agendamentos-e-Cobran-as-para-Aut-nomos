#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfig } from './executor.mjs';
import { freeEnvironment, nativeOverrides } from './connection.mjs';
import { parseInvocation } from './cli-args.mjs';
const directory = dirname(fileURLToPath(import.meta.url));
const config = readConfig();
const args = process.argv.slice(2), invocation = parseInvocation(args);
const isServer = invocation.command === 'app-server' && !invocation.help;
// Metadata commands and T3 text generation still use the independent provider.
const child = isServer
  ? spawn(process.execPath, [join(directory, 'proxy.mjs'), ...args], { stdio: 'inherit', env: freeEnvironment(config) })
  : spawn(config.realCodex, [...args, ...nativeOverrides(config)], { stdio: 'inherit', env: freeEnvironment(config) });
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal));
child.on('error', () => { console.error('FCC native client unavailable'); process.exitCode = 1; });
child.on('close', code => { process.exitCode = code ?? 1; });
