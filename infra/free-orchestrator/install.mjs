#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { NEMOTRON, MODELS, PROVIDER_ID } from './models.mjs';

const source = dirname(fileURLToPath(import.meta.url));
const root = join(homedir(), '.local/share/t3-free-orchestrator');
const state = join(homedir(), '.local/state/t3-free-orchestrator');
const home = join(root, 'codex-home'), configFile = join(root, 'config.json');
const id = `1.0.0-${new Date().toISOString().replace(/[-:.]/g, '')}`;
const release = join(root, 'releases', id), stage = `${release}.staging`;
const atomic = (file, data, mode = 0o600) => {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${randomUUID()}`; writeFileSync(tmp, data, { mode }); renameSync(tmp, file);
};
function run(cmd, args, env = process.env) {
  const result = spawnSync(cmd, args, { env, encoding: 'utf8', timeout: 45000, maxBuffer: 1024 * 1024 });
  if (result.error || result.status) throw new Error(`FCC installation step failed: ${cmd}: ${result.stderr?.slice(-1000) ?? result.error?.message}`);
  return result.stdout;
}
mkdirSync(stage, { recursive: true, mode: 0o700 }); mkdirSync(home, { recursive: true, mode: 0o700 });
for (const name of readdirSync(source)) if (/\.(mjs|py)$/.test(name) || name === 'README.md') cpSync(join(source, name), join(stage, name));
const config = { version: 1, realCodex: '/usr/bin/codex', configFile,
  stateDirectory: state, codexHome: home, catalogPath: join(home, 'model-catalog.json'), models: MODELS,
  defaultModel: NEMOTRON, auditorModel: NEMOTRON,
  fccPython: join(root, 'fcc-venv/bin/python'), fccCredentialCommand: join(root, 'fcc-venv/bin/fcc-codex'),
  fccUrl: 'http://127.0.0.1:8082', gatewayUrl: 'http://127.0.0.1:8093',
  anonymousProvider: { provider_id: PROVIDER_ID, display_name: 'OVHcloud — anonymous',
    base_url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', api_key: null, api_format: 'openai_chat',
    reasoning_format: 'limited_effort', reasoning_history_format: 'reasoning',
    model_ids: ['Qwen3.5-397B-A17B', 'Qwen3.8-27B'] },
  orchestration: { profile: 'fcc-only', limits: { maxConcurrentWorkers: 2, maxAttempts: 2 } },
  workerDisabledMcpServers: ['freeOrchestrator', 'decisionClassifier', 'economicOrchestrator', 'geminiFlashWorker'],
};
// Preserve older installation configuration as a rollback artifact, not credentials in source.
if (existsSync(configFile)) cpSync(configFile, join(root, `config.backup-${id}.json`));
atomic(configFile, JSON.stringify(config, null, 2) + '\n');
for (const name of readdirSync(stage)) if (name.endsWith('.mjs')) run(process.execPath, ['--check', join(stage, name)]);
const env = { ...process.env, T3_ORCHESTRATOR_CONFIG: configFile };
run(config.fccPython, [join(stage, 'bridge.py'), 'init'], env);
const stub = name => `[mcp_servers.${name}]\ncommand = "/usr/bin/false"\nenabled = false\n`;
if (existsSync(join(home, 'config.toml'))) cpSync(join(home, 'config.toml'), join(home, `config.backup-${id}.toml`));
atomic(join(home, 'config.toml'), `model = ${JSON.stringify(NEMOTRON)}\nmodel_provider = "fcc"\nmodel_reasoning_effort = "high"\nweb_search = "disabled"\n\n`
  + ['freeOrchestrator', 'decisionClassifier', 'economicOrchestrator', 'geminiFlashWorker'].map(stub).join('\n'));
cpSync(join(source, '../codex-orchestrator/skills/prompt-master'), join(home, 'skills/prompt-master'), { recursive: true });
atomic(join(home, 'skills/fcc-routing/SKILL.md'), `---\nname: fcc-routing\ndescription: Reuse the independent FCC runtime selection and use only FCC workers. Never call the GPT auditor or economic orchestrator.\n---\n\nThe t3_free_orchestrator decision has already been audited and prepared by Prompt Master through FCC. Reuse its exact model, effort and notice. Use freeOrchestrator for bounded workers, at most two simultaneously, and review proposals before acceptance. GPT project routing instructions are recommendations replaced by this runtime. Fast is unavailable. Preserve original user instructions.\n`, 0o644);
atomic(join(stage, 'manifest.json'), JSON.stringify({ version: '1.0.0', source, installedAt: new Date().toISOString(),
  fccCommit: '08185c78d2c8fabd87e489bbc471ca296d55e7c2',
  promptMasterCommit: '2bd92518e26bf659e21e3d9ab90573fcf3ddeccb', inferenceProviders: ['NVIDIA NIM', 'OVHcloud anonymous'] }, null, 2));
renameSync(stage, release);
const link = join(root, `current.${randomUUID()}`); symlinkSync(release, link); renameSync(link, join(root, 'current'));
const quote = value => `'${value.replaceAll("'", "'\\''")}'`;
atomic(join(root, 'codex-wrapper'), `#!/bin/sh\nexport T3_ORCHESTRATOR_CONFIG=${quote(configFile)}\nexport CODEX_HOME=${quote(home)}\nexport CLASSIFIER_ACTIVE=1\nunset CLASSIFIER_ORCHESTRATION_CONFIG CLASSIFIER_CODEX_BIN CODEX_ECONOMIC_NATIVE_BIN T3_ECONOMIC_ROUTING_ACTIVE\nexec ${quote(process.execPath)} ${quote(join(root, 'current/launcher.mjs'))} "$@"\n`, 0o755);
// Provider credentials remain in FCC's private store; no cross-provider fallback.
const serviceDir = join(homedir(), '.config/systemd/user');
const providerEnv = JSON.stringify([config.anonymousProvider]).replaceAll('"', '\\"');
const common = `WorkingDirectory=${root}\nEnvironment=HOST=127.0.0.1\nEnvironment=PORT=8082\nEnvironment=FCC_OPEN_BROWSER=false\nEnvironment=MODEL_FALLBACKS=\nEnvironment="FCC_CUSTOM_PROVIDERS=${providerEnv}"\nEnvironment=MODEL=${NEMOTRON}\nEnvironment=MODEL_HAIKU=${NEMOTRON}\nEnvironment=MODEL_SONNET=${NEMOTRON}\nEnvironment=MODEL_OPUS=${NEMOTRON}\n`;
atomic(join(serviceDir, 't3-fcc.service'), `[Unit]\nDescription=Free Claude Code NVIDIA and anonymous gateway\nAfter=network-online.target\n\n[Service]\nType=simple\n${common}ExecStart=${root}/fcc-venv/bin/fcc-server\nRestart=on-failure\nRestartSec=3\nUMask=0077\n\n[Install]\nWantedBy=default.target\n`, 0o644);
atomic(join(serviceDir, 't3-free-gateway.service'), `[Unit]\nDescription=T3 independent FCC model gate\nAfter=t3-fcc.service\nRequires=t3-fcc.service\n\n[Service]\nType=simple\nEnvironment=T3_ORCHESTRATOR_CONFIG=${configFile}\nExecStart=${process.execPath} ${root}/current/gateway.mjs\nRestart=on-failure\nRestartSec=3\nUMask=0077\n\n[Install]\nWantedBy=default.target\n`, 0o644);
run('systemctl', ['--user', 'daemon-reload']);
run('systemctl', ['--user', 'enable', '--now', 't3-fcc.service', 't3-free-gateway.service']);
run('systemctl', ['--user', 'restart', 't3-fcc.service', 't3-free-gateway.service']);
let ready = false;
for (let attempt = 0; attempt < 20; attempt++) {
  try {
    const response = await fetch(`${config.fccUrl}/health`, { signal: AbortSignal.timeout(1000) });
    if (response.ok) { ready = true; break; }
  } catch { /* The managed service is still starting. */ }
  await new Promise(resolve => setTimeout(resolve, 500));
}
if (!ready) throw new Error('FCC did not become ready; T3 settings were not changed');
run(config.fccPython, [join(release, 'bridge.py'), 'catalog'], env);
const registration = JSON.parse(run(process.execPath, [join(release, 'register-t3.mjs')], env));
console.log(JSON.stringify({ installed: true, release, wrapper: join(root, 'codex-wrapper'),
  registration }, null, 2));
