import { MODELS, EFFORTS, WORKER } from './models.mjs';
export const DEFAULT_WORKER = WORKER;
export const WORKER_MODELS = MODELS;
export { EFFORTS };
export function explicitFast() { return false; }
export function selectWorker(item) {
  const model = item.model ?? WORKER.model, effort = item.effort ?? WORKER.effort;
  const mode = item.mode ?? 'normal';
  if (!MODELS.includes(model) || !EFFORTS.includes(effort)) throw new Error('Invalid FCC worker model or effort; GPT is unavailable in this runtime');
  if (mode !== 'normal') throw new Error('FCC does not advertise a fast service tier; choose normal');
  if (item.selectionReason !== undefined && (typeof item.selectionReason !== 'string' || item.selectionReason.length > 2000))
    throw new Error('Invalid worker selection reason');
  return { model, effort, mode, selectionReason: item.selectionReason?.trim() || 'Bounded FCC proposal; coordinator reviews and integrates', fastAuthorization: null };
}
export function assertWorkerAuthorization(task) {
  if (!MODELS.includes(task.requested.model) || !EFFORTS.includes(task.requested.effort) || task.requested.mode !== 'normal')
    throw new Error('Worker FCC model, effort or mode is invalid; no fallback');
}
