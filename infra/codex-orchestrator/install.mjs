#!/usr/bin/env node
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const source = dirname(fileURLToPath(import.meta.url));
const root = process.env.CODEX_ORCHESTRATOR_INSTALL ?? join(homedir(), '.local/share/t3-economic-orchestrator');
const state = join(homedir(), '.local/state/t3-economic-orchestrator');
const version = '2.2.0';
const releaseId = version + '-' + new Date().toISOString().replace(/[-:.]/g, '');
const release = join(root, 'releases', releaseId), stage = release + '.staging';
const quote = value => `'${value.replaceAll("'", "'\\''")}'`;
const atomic = (file, text, mode = 0o600) => { mkdirSync(dirname(file), { recursive: true }); const temp = file + '.' + randomUUID(); writeFileSync(temp, text, { mode }); renameSync(temp, file); };
const link = (target, file) => { const temp = file + '.' + randomUUID(); symlinkSync(target, temp); renameSync(temp, file); };
function run(command, args, cwd, input) {
  const result = spawnSync(command, args, { cwd, input, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
  if (result.error || result.status) throw new Error(result.stderr || result.error?.message || `Failed: ${command}`);
  return result.stdout;
}
mkdirSync(root, { recursive: true, mode: 0o700 }); mkdirSync(state, { recursive: true, mode: 0o700 });
const configFile = join(root, 'config.json');
if (!existsSync(configFile)) throw new Error('Instale os caminhos do Codex/T3 em config.json antes de ativar; nenhuma configuração foi adivinhada.');
const previous = JSON.parse(readFileSync(configFile, 'utf8'));
const codexFile = join(homedir(), '.codex/config.toml');
const mcpNames = JSON.parse(run('python3', ['-c', 'import sys,tomllib,json; print(json.dumps(list(tomllib.loads(sys.stdin.read()).get("mcp_servers",{}))))'], undefined, readFileSync(codexFile, 'utf8')));
const backup = join(state, 'install-backups', releaseId);
mkdirSync(backup, { recursive: true, mode: 0o700 });
const files = [configFile, codexFile, ...['Code', 'Code - OSS', 'Cursor'].map(name => join(homedir(), '.config', name, 'User/settings.json')),
  ...['codex-wrapper', 't3-orchestrator', 'codex-vscode', 'codex-vscode-oss', 'codex-cursor', 'README.md'].map(name => join(root, name)),
  ...['codex', 't3-orchestrator'].map(name => join(homedir(), '.local/bin', name)),
  join(homedir(), '.codex/skills/reasoning-effort/SKILL.md'),
  join(homedir(), '.codex/skills/prompt-master'),
  ...['.zshenv', '.zshrc', '.bashrc', '.profile', '.bash_profile'].map(name => join(homedir(), name))];
const snapshots = files.map((file, i) => { let info; try { info = lstatSync(file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  return { file, exists: !!info, mode: info && (info.mode & 0o777), symlink: info?.isSymbolicLink() ? readlinkSync(file) : null, saved: join(backup, String(i)) }; });
for (const snapshot of snapshots) if (snapshot.exists) {
  if (snapshot.symlink) writeFileSync(snapshot.saved, snapshot.symlink, { mode: 0o600 });
  else { cpSync(snapshot.file, snapshot.saved, { recursive: true }); chmodSync(snapshot.saved, lstatSync(snapshot.file).isDirectory() ? 0o700 : 0o600); }
}
atomic(join(backup, 'files.json'), JSON.stringify(snapshots, null, 2));
let activated = false, oldCurrent;
try {
  mkdirSync(stage, { recursive: true, mode: 0o700 });
  for (const file of readdirSync(source)) if (/\.mjs$/.test(file) || ['package.json', 'package-lock.json', 'README.md', 'DESIGN.md'].includes(file)) cpSync(join(source, file), join(stage, file));
  if (existsSync(join(source, 'skills'))) cpSync(join(source, 'skills'), join(stage, 'skills'), { recursive: true });
  cpSync(join(source, '../codex-classifier/dist'), join(stage, 'classifier/dist'), { recursive: true });
  cpSync(join(source, '../codex-classifier/package.json'), join(stage, 'classifier/package.json'));
  run('npm', ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], stage);
  for (const file of readdirSync(stage)) if (file.endsWith('.mjs')) run(process.execPath, ['--check', join(stage, file)]);
  const hashes = Object.fromEntries(readdirSync(stage).filter(file => file.endsWith('.mjs')).map(file => [file, createHash('sha256').update(readFileSync(join(stage, file))).digest('hex')]));
  atomic(join(stage, 'manifest.json'), JSON.stringify({ version, releaseId, installedAt: new Date().toISOString(), source: resolve(source), hashes }, null, 2));
  // All processes use the stable operator configuration, not a copied credential file.
  const config = { ...previous, version: 2, orchestration: { ...previous.orchestration, profile: 'sol-luna',
    coordinator: { model: 'gpt-6.1-sol' }, worker: { model: 'gpt-6-luna', mode: 'normal', effort: 'max' },
    auditor: { model: 'gpt-6.1-sol', effort: 'low' }, limits: { maxConcurrentWorkers: 2, maxAttempts: 2 } },
    workerDisabledMcpServers: [...new Set([...mcpNames, 'economicOrchestrator'])] };
  // Validate every module import before activation. No inference or job execution.
  const environment = { ...process.env, T3_ORCHESTRATOR_CONFIG: configFile };
  const imported = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(join(stage, 'executor.mjs'))}); await import(${JSON.stringify(join(stage, 'router.mjs'))});`], { env: environment, encoding: 'utf8' });
  if (imported.status) throw new Error(imported.stderr);
  const { diagnose } = await import(join(stage, 'doctor.mjs'));
  const readiness = await diagnose(config);
  if (!readiness.orchestrationMcp || !readiness.coordinator.available || !readiness.worker.available || !readiness.worker.efforts?.includes('max')) {
    throw new Error('Perfil indisponível no backend; nenhuma ativação realizada.');
  }
  // Enforce explicit fast consent in SQLite, including already-loaded v2 MCP clients.
  const { TaskStore } = await import(join(stage, 'task-store.mjs'));
  const store = new TaskStore(config); store.close();
  renameSync(stage, release);
  try { oldCurrent = run('readlink', [join(root, 'current')]).trim(); } catch { oldCurrent = null; }
  link(release, join(root, 'current')); activated = true;
  atomic(configFile, JSON.stringify(config, null, 2) + '\n');
  const env = `export T3_ORCHESTRATOR_CONFIG=${quote(configFile)}\nexport CLASSIFIER_ORCHESTRATION_CONFIG=${quote(configFile)}\n`;
  const wrapper = (entry, extra = '') => `#!/bin/sh\n${env}${extra}exec ${quote(process.execPath)} ${quote(join(root, 'current', entry))} "$@"\n`;
  atomic(join(root, 'codex-wrapper'), wrapper('launcher.mjs'), 0o755);
  atomic(join(root, 't3-orchestrator'), wrapper('orchestrator.mjs'), 0o755);
  atomic(join(root, 'README.md'), readFileSync(join(release, 'README.md')));
  atomic(join(homedir(), '.codex/skills/reasoning-effort/SKILL.md'), readFileSync(join(release, 'skills/reasoning-effort/SKILL.md')), 0o644);
  cpSync(join(release, 'skills/prompt-master'), join(homedir(), '.codex/skills/prompt-master'), { recursive: true });
  for (const [name, editor] of [['codex-vscode', '.vscode'], ['codex-vscode-oss', '.vscode-oss'], ['codex-cursor', '.cursor']]) atomic(join(root, name), wrapper('editor-launcher.mjs', `export CODEX_ECONOMIC_EDITOR=${quote(editor)}\n`), 0o755);
  // Existing root path remains the client entry point, so no T3 database rewrite.
  // The helper edits only owned client keys and validates JSONC/TOML candidates.
  run(process.execPath, [join(release, 'install-clients.mjs'), '--runtime-root', root, '--preserve-wrappers']);
  atomic(join(state, 'installed.json'), JSON.stringify({ version, releaseId, release, backup, profile: config.orchestration.profile, readiness }, null, 2));
  console.log(JSON.stringify({ installed: true, releaseId, profile: config.orchestration.profile, backup,
    reload: 'Recarregue uma vez os clientes já abertos; novos processos usam o perfil automaticamente.' }, null, 2));
} catch (error) {
  for (const snapshot of snapshots) {
    if (!snapshot.exists) rmSync(snapshot.file, { force: true });
    else if (snapshot.symlink) link(snapshot.symlink, snapshot.file);
    else if (lstatSync(snapshot.saved).isDirectory()) {
      rmSync(snapshot.file, { recursive: true, force: true });
      cpSync(snapshot.saved, snapshot.file, { recursive: true }); chmodSync(snapshot.file, snapshot.mode);
    } else atomic(snapshot.file, readFileSync(snapshot.saved), snapshot.mode);
  }
  if (activated && oldCurrent) link(oldCurrent, join(root, 'current'));
  else if (activated) rmSync(join(root, 'current'), { force: true });
  rmSync(stage, { recursive: true, force: true });
  throw new Error(`Instalação revertida: ${error.message}`);
}
