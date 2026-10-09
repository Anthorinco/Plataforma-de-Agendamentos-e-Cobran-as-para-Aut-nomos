#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const extensions = join(homedir(), process.env.CODEX_ECONOMIC_EDITOR ?? '.vscode', 'extensions');
const fallback = join(homedir(), '.vscode', 'extensions');
let binary;
for (const folder of [extensions, fallback]) {
  try {
    const registry = JSON.parse(readFileSync(join(folder, 'extensions.json'), 'utf8'));
    const extension = registry.find(item => item.identifier?.id === 'openai.chatgpt');
    if (!extension) continue;
    const native = join(folder, extension.relativeLocation, 'bin', 'linux-x86_64', 'codex');
    if (existsSync(native)) { binary = native; break; }
  } catch { /* An editor without this extension uses the configured system CLI. */ }
}
if (binary) process.env.CODEX_ECONOMIC_NATIVE_BIN = binary;
await import('./launcher.mjs');
