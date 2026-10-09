import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { processIdentity } from './task-store.mjs';

export function registerRuntime(config, client = 'app-server') {
  const root = dirname(fileURLToPath(import.meta.url));
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
  const folder = join(config.stateDirectory, 'processes'); mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = join(folder, String(process.pid) + '.json');
  writeFileSync(file, JSON.stringify({ pid: process.pid, identity: processIdentity(process.pid), releaseId: manifest.releaseId,
    version: manifest.version, client, startedAt: new Date().toISOString() }), { mode: 0o600 });
  process.on('exit', () => { try { unlinkSync(file); } catch { /* May have been pruned. */ } });
}
export function installedStatus(config) {
  const folder = join(config.stateDirectory, 'processes');
  const installed = join(config.stateDirectory, 'installed.json');
  const active = [];
  for (const name of existsSync(folder) ? readdirSync(folder) : []) {
    try { const item = JSON.parse(readFileSync(join(folder, name), 'utf8'));
      if (processIdentity(item.pid) === item.identity) active.push({ ...item, identity: undefined });
      else unlinkSync(join(folder, name));
    } catch { /* A concurrently closed runtime has no active receipt. */ }
  }
  return { installed: existsSync(installed) ? JSON.parse(readFileSync(installed, 'utf8')) : null,
    profile: config.orchestration?.profile ?? 'economic', active,
    note: 'Processos anteriores à versão 2 não registram recibos; clientes já abertos precisam recarregar uma vez.' };
}
