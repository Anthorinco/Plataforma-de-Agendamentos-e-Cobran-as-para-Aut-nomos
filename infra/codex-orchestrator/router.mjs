// Compatibility entry: the classifier owns proposal policy and the single Sol audit.
export { route, routeTask, parseControls } from './classifier/dist/routing.js';
export { ROUTING_AUDITOR } from './classifier/dist/policy.js';
import { classificarModeloEEsforco } from './classifier/dist/adapter.js';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
process.env.CLASSIFIER_ORCHESTRATION_CONFIG ??= process.env.T3_ORCHESTRATOR_CONFIG
  ?? join(dirname(fileURLToPath(import.meta.url)), 'config.json');
export function routeAudited(prompt, options = {}) {
  const { signal, ...input } = options;
  return classificarModeloEEsforco({ prompt, ...input }, { signal });
}
