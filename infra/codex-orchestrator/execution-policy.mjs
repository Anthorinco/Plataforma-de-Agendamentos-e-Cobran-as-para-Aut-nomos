import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const DEFAULT_WORKER = Object.freeze({ model: 'gpt-6-luna', effort: 'max', mode: 'normal' });
export const WORKER_MODELS = ['gpt-6-luna', 'gpt-6.1-sol'];
export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];

// The classifier writes this conversation-scoped state only for an explicit mode command.
// Recheck at claim AND launch so MODO NORMAL also revokes queued/retried fast work.
export function explicitFast(scope) {
  if (typeof scope !== 'string' || !/^[a-f0-9]{64}$/.test(scope)) return false;
  try {
    const state = JSON.parse(readFileSync(join(process.env.CODEX_HOME ?? join(homedir(), '.codex'), 'classifier-modes', `${scope}.json`), 'utf8'));
    return state.mode === 'fast' && state.explicitFast === true && state.source === 'user-mode-command';
  } catch { return false; }
}

export function selectWorker(item, scope) {
  const model = item.model ?? DEFAULT_WORKER.model;
  const effort = item.effort ?? DEFAULT_WORKER.effort;
  const mode = item.mode ?? DEFAULT_WORKER.mode;
  if (!WORKER_MODELS.includes(model) || !EFFORTS.includes(effort) || !['normal', 'fast'].includes(mode))
    throw new Error('Invalid worker model, effort or mode');
  if (item.selectionReason !== undefined && typeof item.selectionReason !== 'string')
    throw new Error('Invalid worker selection reason');
  const selectionReason = item.selectionReason?.trim() ?? '';
  if (typeof selectionReason !== 'string' || selectionReason.length > 2000)
    throw new Error('Invalid worker selection reason');
  if (model === 'gpt-6.1-sol' && !selectionReason)
    throw new Error('Sol worker requires selectionReason: critical logic, unresolved ambiguity or explicit request');
  if (mode === 'fast' && !explicitFast(scope))
    throw new Error('Fast requires an explicit MODO FAST command in this conversation and its real sessionId');
  return { model, effort, mode, selectionReason: selectionReason || 'Bounded task; Luna proposal reviewed by Sol',
    fastAuthorization: mode === 'fast' ? scope : null };
}

export function assertWorkerAuthorization(task, scope) {
  if (!WORKER_MODELS.includes(task.requested.model) || !EFFORTS.includes(task.requested.effort))
    throw new Error('Worker model or effort is invalid');
  if (task.requested.mode === 'normal') return;
  if (task.requested.mode !== 'fast' || task.fastAuthorization !== scope || !explicitFast(scope))
    throw new Error('Worker fast authorization missing or revoked; resume in normal mode or explicitly request fast');
}
