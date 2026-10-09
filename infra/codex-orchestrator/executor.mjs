import { spawn } from 'node:child_process';
import { chmodSync, closeSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { TaskStore, processIdentity } from './task-store.mjs';

const directory = dirname(fileURLToPath(import.meta.url));
export function readConfig(configFile = process.env.T3_ORCHESTRATOR_CONFIG ?? join(directory, 'config.json')) {
  const config = JSON.parse(readFileSync(configFile, 'utf8'));
  config.configFile = resolve(configFile);
  config.realCodex = process.env.CODEX_ECONOMIC_NATIVE_BIN ?? config.realCodex;
  return config;
}
function publicTask(task, cwd, full = true) {
  const fields = ['id', 'jobId', 'key', 'title', 'position', 'dependsOn', 'acceptance', 'requested',
    'status', 'attempts', 'maxAttempts', 'blockers', 'revision', 'createdAt', 'updatedAt',
    'startedAt', 'completedAt', 'acceptedAt', 'lastError', 'evidence', 'selectionReason'];
  const value = Object.fromEntries(fields.filter(key => task[key] !== undefined).map(key => [key, task[key]]));
  value.allowedPaths = task.allowedPaths.map(path => relative(cwd, path));
  if (full) { value.result = task.result; value.receipt = task.receipt; }
  return value;
}
function publicJob(job, full = true) {
  const { id, objective, cwd, createdAt, updatedAt, cancelledAt, status, counts } = job;
  return { id, objective, cwd, createdAt, updatedAt, cancelledAt, status, counts,
    tasks: job.tasks.map(task => publicTask(task, cwd, full)),
    execution: 'read-only proposals; parent integrates and supplies acceptance evidence',
    pathContract: 'allowedPaths reserves proposal paths; it does not confine workspace reads' };
}
// Never signal a portable PID or a process whose Linux start time changed.
function terminate(worker) {
  if (!worker.identity?.startsWith('linux:')) return;
  try { if (processIdentity(worker.pid) === worker.identity) process.kill(worker.pid, 'SIGTERM'); }
  catch (error) { if (error.code !== 'ESRCH') throw new Error('Unable to terminate owned worker'); }
}
export class Engine {
  constructor(config) { this.config = { ...config }; this.store = new TaskStore(this.config); }
  close() { this.store.close(); }
  _reconcile() { for (const worker of this.store.reconcile().workers) terminate(worker); }
  create(input) { return publicJob(this.store.createJob(input)); }
  async dispatch(jobId) {
    this._reconcile();
    const claimed = this.store.claimReady(jobId);
    for (const task of claimed) {
      let child, fd, identity;
      try {
        const privateDirectory = join(realpathSync(this.config.stateDirectory), 'workers', `${task.id}-${task.attempts}`);
        mkdirSync(privateDirectory, { recursive: true, mode: 0o700 }); chmodSync(privateDirectory, 0o700);
        const configFile = join(privateDirectory, 'config.json');
        // Snapshot programmatic configuration too; a later config edit cannot change this claim.
        writeFileSync(configFile, JSON.stringify(this.config), { flag: 'wx', mode: 0o600 });
        fd = openSync(join(privateDirectory, 'runtime.log'), 'wx', 0o600);
        child = spawn(process.execPath, ['--no-warnings', join(directory, 'worker-runtime.mjs'), task.id, task.token, jobId, configFile],
          { detached: true, stdio: ['ignore', fd, fd], env: { ...process.env,
            CLASSIFIER_ACTIVE: '1', T3_ECONOMIC_MANAGED_WORKER: '1' } });
        await new Promise((ok, fail) => { child.once('spawn', ok); child.once('error', fail); });
        identity = processIdentity(child.pid);
        if (!identity) throw new Error('Worker exited before attachment');
        this.store.attachWorker(task.id, task.token, { pid: child.pid, identity });
        child.unref();
      } catch {
        if (child?.pid) {
          try { identity ??= processIdentity(child.pid); terminate({ pid: child.pid, identity }); }
          catch { /* An unverifiable process is never signalled. */ }
          child.unref();
        }
        // Cancellation/reconciliation may already have invalidated this claim.
        try { this.store.fail(task.id, task.token, { message: 'Worker spawn or attachment failed' }); } catch { /* Stale claim. */ }
      } finally { if (fd !== undefined) closeSync(fd); }
    }
    return this.status(jobId);
  }
  status(jobId) {
    const job = this.store.getJob(jobId), value = publicJob(job);
    value.recoveryNeeded = job.tasks.some(task => task.status === 'running' && (task.leaseUntil <= Date.now()
      || (task.workerPid !== null && processIdentity(task.workerPid) !== task.workerIdentity)));
    return value;
  }
  list(options = {}) { return this.store.listJobs(options).map(job => publicJob(job, false)); }
  accept(taskId, evidence) {
    const task = this.store.accept(taskId, { evidence: Array.isArray(evidence) ? evidence : evidence?.evidence });
    return { ...publicTask(task, this.store._job(task.jobId).cwd), nextAction: 'Coordinator may dispatch dependent tasks' };
  }
  retry(taskId, options) {
    this._reconcile();
    const task = this.store.retry(taskId, options);
    return publicTask(task, this.store._job(task.jobId).cwd);
  }
  reject(taskId, options) {
    this._reconcile();
    const task = this.store.reject(taskId, options);
    return publicTask(task, this.store._job(task.jobId).cwd);
  }
  cancel(jobId) {
    const { workers } = this.store.cancelJob(jobId);
    for (const worker of workers) terminate(worker);
    return this.status(jobId);
  }
  resume(jobId) { return this.dispatch(jobId); } // claimReady never retries interrupted claims.
  async wait(jobId, timeoutMs = 15_000) {
    if (!Number.isFinite(timeoutMs) || timeoutMs < 0 || timeoutMs > 15_000) throw new Error('Wait timeout must be 0..15000ms');
    let job = this.status(jobId);
    const signature = value => JSON.stringify([value.status, value.tasks.map(task => [task.status, task.attempts])]);
    const initial = signature(job), deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline && !['completed', 'cancelled', 'interrupted'].includes(job.status)) {
      await delay(Math.min(500, deadline - Date.now())); job = this.status(jobId);
      if (signature(job) !== initial) break;
    }
    return job;
  }
}
