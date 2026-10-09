import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { agentOverrides } from './policy.mjs';

// Read-only backend diagnostics. No thread or model turn is created.
export async function diagnose(config, overrides = agentOverrides(config)) {
  const child = spawn(config.realCodex, ['app-server', '--listen', 'stdio://', ...overrides], { stdio: ['pipe', 'pipe', 'pipe'] });
  let diagnostics = '', timer;
  child.stderr.on('data', chunk => { diagnostics = (diagnostics + chunk.toString()).slice(-2000); });
  child.stdin.on('error', () => {});
  const lines = createInterface({ input: child.stdout });
  const closed = new Promise(resolve => child.once('close', resolve));
  try {
    return await new Promise((resolve, reject) => {
      const results = new Map();
      const send = message => child.stdin.write(JSON.stringify(message) + '\n');
      timer = setTimeout(() => reject(new Error('Backend diagnostic timed out')), 15000);
      child.once('error', () => reject(new Error('Native backend could not start')));
      child.once('close', () => reject(new Error('Native backend exited before configuration was readable')));
      lines.on('line', line => {
        let message; try { message = JSON.parse(line); } catch { return; }
        if (![1, 2, 3, 4].includes(message.id)) return;
        if (message.error) { reject(new Error(`Backend rejected diagnostic ${message.id}: ${message.error.code}`)); return; }
        results.set(message.id, message.result);
        if (message.id === 1) {
          send({ method: 'initialized', params: {} });
          send({ id: 2, method: 'configRequirements/read' });
          send({ id: 3, method: 'config/read', params: { includeLayers: false } });
          send({ id: 4, method: 'model/list', params: { includeHidden: false } });
        }
        if (results.size === 4) {
          const models = results.get(4).data ?? [];
          const selection = name => { const model = models.find(m => m.model === name || m.id === name);
            return model ? { available: true, efforts: model.supportedReasoningEfforts?.map(x => typeof x === 'string' ? x : x.reasoningEffort),
              fastSupported: model.additionalSpeedTiers?.includes('fast') ?? false } : { available: false }; };
          resolve({ success: true, backend: results.get(1).userAgent, requirementsReadable: true,
            orchestrationMcp: results.get(3).config?.mcp_servers?.economicOrchestrator?.enabled === true,
            coordinator: { model: config.orchestration?.coordinator?.model ?? 'gpt-6.1-sol', ...selection(config.orchestration?.coordinator?.model ?? 'gpt-6.1-sol') },
            worker: { model: config.orchestration?.worker?.model ?? 'gpt-6-luna', ...selection(config.orchestration?.worker?.model ?? 'gpt-6-luna') },
            note: 'Catalog availability does not prove remaining quota or accepted billing tier.' });
        }
      });
      send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'codex-orchestrator-doctor', version: '2.1.0' },
        capabilities: { experimentalApi: true } } });
    });
  } catch (error) {
    // Do not expose arbitrary stderr/config/credentials. Classify useful known faults.
    const transport = diagnostics.match(/invalid transport\s+in `mcp_servers\.([\w-]+)`/);
    if (transport) throw new Error(`Invalid MCP transport: ${transport[1]}`);
    throw error;
  } finally {
    clearTimeout(timer); child.stdin.end();
    const force = setTimeout(() => child.kill('SIGKILL'), 2000);
    await closed; clearTimeout(force); lines.close();
  }
}
