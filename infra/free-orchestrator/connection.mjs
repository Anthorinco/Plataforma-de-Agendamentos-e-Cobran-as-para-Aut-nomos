import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const directory = dirname(fileURLToPath(import.meta.url));

export function credentials(config) {
  const result = spawnSync(config.fccPython, [join(directory, 'bridge.py'), 'credentials'], {
    env: { ...process.env, T3_ORCHESTRATOR_CONFIG: config.configFile }, encoding: 'utf8', timeout: 10000, maxBuffer: 16384,
  });
  if (result.error || result.status) throw new Error('FCC local credentials unavailable; configure the FCC interface');
  const value = JSON.parse(result.stdout);
  if (typeof value.token !== 'string' || !value.token) throw new Error('FCC proxy token unavailable');
  return value;
}

export function freeEnvironment(config) {
  const env = { ...process.env, CODEX_HOME: config.codexHome, CLASSIFIER_ACTIVE: '1', T3_FREE_ROUTING_ACTIVE: '1' };
  for (const key of Object.keys(env)) if (/^(OPENAI_|CLASSIFIER_|CODEX_ECONOMIC_|T3_ECONOMIC_)/.test(key) ||
    ['CODEX_API_KEY', 'CODEX_INTERNAL_ORIGINATOR_OVERRIDE', 'CODEX_THREAD_ID'].includes(key)) delete env[key];
  env.CLASSIFIER_ACTIVE = '1';
  env.T3_ORCHESTRATOR_CONFIG = config.configFile;
  return env;
}

export function nativeOverrides(config) {
  const url = new URL(config.gatewayUrl);
  if (url.hostname !== '127.0.0.1' || url.protocol !== 'http:') throw new Error('FCC gateway must be local');
  const values = {
    model_provider: 'fcc',
    'model_providers.fcc.name': 'Free Claude Code',
    'model_providers.fcc.base_url': `${url.origin}/v1`,
    'model_providers.fcc.wire_api': 'responses',
    'model_providers.fcc.requires_openai_auth': false,
    'model_providers.fcc.request_max_retries': 0,
    'model_providers.fcc.stream_max_retries': 0,
    'model_providers.fcc.auth.command': config.fccCredentialCommand,
    'model_providers.fcc.auth.args': ['--print-proxy-auth-token'],
    model_catalog_json: config.catalogPath,
    service_tier: 'default',
    'features.multi_agent': false,
    'mcp_servers.decisionClassifier.command': '/usr/bin/false',
    'mcp_servers.economicOrchestrator.command': '/usr/bin/false',
    'mcp_servers.geminiFlashWorker.command': '/usr/bin/false',
    'mcp_servers.decisionClassifier.enabled': false,
    'mcp_servers.economicOrchestrator.enabled': false,
    'mcp_servers.geminiFlashWorker.enabled': false,
  };
  // Disabled transports still need an existing definition; the isolated home
  // supplies these stubs so project config cannot activate GPT infrastructure.
  return Object.entries(values).flatMap(([key, value]) => ['-c', `${key}=${JSON.stringify(value)}`]);
}
