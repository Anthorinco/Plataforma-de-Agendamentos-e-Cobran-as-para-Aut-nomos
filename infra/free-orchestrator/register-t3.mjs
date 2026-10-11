#!/usr/bin/env node
import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { KIMI, NEMOTRON, HEAVY, LIGHT } from './models.mjs';

const root = join(homedir(), '.local/share/t3-free-orchestrator');
const file = join(homedir(), '.t3/userdata/settings.json');
const original = readFileSync(file, 'utf8');
const settings = JSON.parse(original);
const previous = settings.providerInstances?.fcc;
if (previous && previous.driver !== 'codex') throw new Error('fcc is already owned by another T3 driver');
settings.providerInstances = { ...settings.providerInstances, fcc: {
  ...previous, driver: 'codex', displayName: 'Free Claude Code', enabled: true,
  accentColor: previous?.accentColor ?? '#22c55e',
  config: { ...previous?.config, setupMode: 'existing', binaryPath: join(root, 'codex-wrapper'),
    homePath: join(root, 'codex-home'), customModels: [
      { slug: NEMOTRON, name: 'Nemotron 3 Super — FCC / NVIDIA' },
      { slug: KIMI, name: 'Kimi K3 — FCC / NVIDIA (opcional)' },
      { slug: HEAVY, name: 'Qwen3.5 397B — FCC / OVH anônimo' },
      { slug: LIGHT, name: 'Qwen3.8 27B — FCC / OVH anônimo' },
    ] },
} };
// T3 uses this global selection for titles, branch names and other generated
// text, including FCC threads. Keep those requests on FCC as well.
settings.textGenerationModelSelection = {
  instanceId: 'fcc', model: NEMOTRON, options: [{ id: 'reasoningEffort', value: 'low' }],
};
settings.sourceControlWriterModelSelection = null;
const backupDir = join(homedir(), '.local/state/t3-free-orchestrator/install-backups');
mkdirSync(backupDir, { recursive: true, mode: 0o700 });
const backup = join(backupDir, `t3-settings-${Date.now()}.json`);
writeFileSync(backup, original, { mode: 0o600, flag: 'wx' });
const temporary = `${file}.${randomUUID()}`;
writeFileSync(temporary, JSON.stringify(settings, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
if (readFileSync(file, 'utf8') !== original) throw new Error('T3 settings changed concurrently; registration was not applied');
renameSync(temporary, file);
chmodSync(file, 0o600);
console.log(JSON.stringify({ registered: 'fcc', models: 4, auxiliaryTextProvider: 'fcc', backup }));
