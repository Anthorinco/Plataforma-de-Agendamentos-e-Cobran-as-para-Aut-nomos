import { assertWorkerAuthorization, selectWorker } from './execution-policy.mjs';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { chmodSync, closeSync, constants, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

const LEASE = 60_000;
const RESERVED = new Set(['running', 'review']);
const TERMINAL = new Set(['failed', 'interrupted', 'cancelled']);
function check(condition, message) { if (!condition) throw new Error(message); }
function string(value, label, max, empty = false) {
  check(typeof value === 'string' && (empty || value.trim()) && value.length <= max && !value.includes('\0'), `Invalid ${label}`);
  return value;
}
function strings(value, label, maxItems, maxLength, required = false) {
  check(Array.isArray(value) && value.length <= maxItems && (!required || value.length > 0), `Invalid ${label}`);
  return value.map(v => string(v, label, maxLength));
}
function json(value, label, limit) {
  let encoded;
  try { encoded = JSON.stringify(value); } catch { throw new Error(`Invalid ${label} JSON`); }
  check(typeof encoded === 'string' && Buffer.byteLength(encoded) <= limit, `${label} must be bounded JSON (${limit} bytes)`);
  return encoded;
}
function within(root, path) {
  const rel = relative(root, path);
  return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`));
}
function gitPath(root, path) { return relative(root, path).split(sep).some(part => part.toLowerCase() === '.git'); }

export function canonicalWorkspace(cwd) {
  string(cwd, 'workspace', 32_768);
  const path = realpathSync(cwd);
  check(statSync(path).isDirectory(), 'Workspace must be an existing directory');
  return path;
}

export function canonicalPaths(cwd, paths) {
  const root = canonicalWorkspace(cwd);
  return [...new Set(strings(paths, 'allowedPaths', 256, 4096).map(path => {
    check(!isAbsolute(path), 'Allowed paths must be relative');
    check(!path.split(/[\\/]/).some(part => part.toLowerCase() === '.git'), '.git paths are forbidden');
    let depth = 0;
    for (const part of path.split(sep)) {
      if (part === '..') { check(depth > 0, 'Traversal escapes workspace'); depth--; }
      else if (part && part !== '.') depth++;
    }
    const target = resolve(root, path);
    check(within(root, target) && !gitPath(root, target), 'Allowed path escapes workspace');
    let ancestor = target;
    const suffix = [];
    for (;;) {
      try { lstatSync(ancestor); break; }
      catch (error) {
        if (error.code !== 'ENOENT') throw error;
        const parent = dirname(ancestor);
        check(parent !== ancestor, 'No existing ancestor');
        suffix.unshift(relative(parent, ancestor)); ancestor = parent;
      }
    }
    const base = realpathSync(ancestor); // Dangling links fail rather than becoming future files.
    check(!suffix.length || statSync(base).isDirectory(), 'Ancestor must be a directory');
    const canonical = resolve(base, ...suffix);
    check(within(root, base) && within(root, canonical) && !canonical.split(sep).some(part => part.toLowerCase() === '.git'),
      'Symlink escapes workspace or enters .git');
    return canonical;
  }))];
}

export function pathsOverlap(a, b) { return within(resolve(a), resolve(b)) || within(resolve(b), resolve(a)); }

// Linux identity survives PID reuse. Other platforms explicitly offer only a
// best-effort PID identity: signal 0 probes existence and never terminates a process.
export function processIdentity(pid) {
  check(Number.isSafeInteger(pid) && pid > 0, 'Invalid worker PID');
  if (process.platform === 'linux') {
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
      const fields = stat.slice(stat.lastIndexOf(')') + 2).trim().split(/\s+/);
      if (['Z', 'X', 'x'].includes(fields[0])) return null;
      check(/^\d+$/.test(fields[19] ?? ''), 'Invalid /proc process identity');
      return `linux:${pid}:${fields[19]}`;
    } catch (error) { if (['ENOENT', 'ESRCH'].includes(error.code)) return null; throw error; }
  }
  try { process.kill(pid, 0); }
  catch (error) { if (error.code === 'ESRCH') return null; if (error.code !== 'EPERM') throw error; }
  return `portable:${pid}:pid-reuse-unverifiable`;
}

export class TaskStore {
  constructor(config) {
    string(config?.stateDirectory, 'stateDirectory', 32_768);
    mkdirSync(config.stateDirectory, { recursive: true, mode: 0o700 });
    const directory = realpathSync(config.stateDirectory);
    chmodSync(directory, 0o700);
    this.file = join(directory, 'jobs.sqlite');
    try { closeSync(openSync(this.file, constants.O_CREAT | constants.O_EXCL | constants.O_RDWR, 0o600)); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    check(lstatSync(this.file).isFile() && !lstatSync(this.file).isSymbolicLink(), 'Database must be a regular file');
    chmodSync(this.file, 0o600);
    for (const suffix of ['-wal', '-shm']) {
      try {
        check(lstatSync(this.file + suffix).isFile(), 'Database sidecar must be a regular file');
        chmodSync(this.file + suffix, 0o600);
      } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    const configured = Number(config.orchestration?.limits?.maxConcurrentWorkers ?? 2);
    this.maxWorkers = Math.max(1, Math.min(2, Number.isFinite(configured) ? Math.floor(configured) : 2));
    this.db = new DatabaseSync(this.file);
    try {
      this.db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
      this._tx(() => {
        const version = this.db.prepare('PRAGMA user_version').get().user_version;
        check([0, 1, 2].includes(version), 'Unsupported TaskStore schema version');
        this.db.exec(`
          CREATE TABLE IF NOT EXISTS jobs (
            id TEXT PRIMARY KEY, objective TEXT NOT NULL, cwd TEXT NOT NULL, scope TEXT,
            createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL, cancelledAt INTEGER
          );
          CREATE TABLE IF NOT EXISTS tasks (
            id TEXT PRIMARY KEY, jobId TEXT NOT NULL REFERENCES jobs(id), key TEXT NOT NULL,
            position INTEGER NOT NULL, title TEXT NOT NULL, prompt TEXT NOT NULL, context TEXT NOT NULL,
            dependsOn TEXT NOT NULL, allowedPaths TEXT NOT NULL, acceptance TEXT NOT NULL,
            requestedModel TEXT NOT NULL, requestedMode TEXT NOT NULL, requestedEffort TEXT NOT NULL,
            status TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, maxAttempts INTEGER NOT NULL DEFAULT 2,
            token TEXT, workerPid INTEGER, workerIdentity TEXT, leaseUntil INTEGER,
            result TEXT, receipt TEXT, evidence TEXT, lastError TEXT, retryReason TEXT,
            revision INTEGER NOT NULL DEFAULT 0, createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL,
            startedAt INTEGER, completedAt INTEGER, acceptedAt INTEGER, UNIQUE(jobId,key)
          );
          CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT, jobId TEXT NOT NULL REFERENCES jobs(id),
            taskId TEXT REFERENCES tasks(id), type TEXT NOT NULL, at INTEGER NOT NULL, payload TEXT NOT NULL
          );
          CREATE INDEX IF NOT EXISTS tasks_job ON tasks(jobId,position);
          CREATE INDEX IF NOT EXISTS tasks_status ON tasks(status);
          CREATE INDEX IF NOT EXISTS events_job ON events(jobId,id);
        `);
        if (version < 2) {
          this.db.exec('ALTER TABLE tasks ADD COLUMN fastAuthorization TEXT; ALTER TABLE tasks ADD COLUMN selectionReason TEXT;');
        }
        // Old already-loaded MCP processes cannot insert or start their hardcoded fast jobs.
        // Historical completed fast records remain accurate and readable.
        this.db.exec(`
          CREATE TRIGGER IF NOT EXISTS require_explicit_fast_insert BEFORE INSERT ON tasks
          WHEN NEW.requestedMode='fast' AND (NEW.fastAuthorization IS NULL OR
            NOT EXISTS(SELECT 1 FROM jobs WHERE id=NEW.jobId AND scope=NEW.fastAuthorization))
          BEGIN SELECT RAISE(ABORT, 'Fast requires explicit conversation authorization; reload the orchestrator'); END;
          DROP TRIGGER IF EXISTS require_explicit_fast_claim;
          CREATE TRIGGER require_explicit_fast_claim BEFORE UPDATE ON tasks
          WHEN NEW.status IN ('pending','running') AND NEW.requestedMode='fast' AND
            (OLD.status<>NEW.status OR OLD.requestedMode IS NOT NEW.requestedMode OR OLD.fastAuthorization IS NOT NEW.fastAuthorization) AND
            (NEW.fastAuthorization IS NULL OR NOT EXISTS(SELECT 1 FROM jobs WHERE id=NEW.jobId AND scope=NEW.fastAuthorization))
          BEGIN SELECT RAISE(ABORT, 'Fast requires explicit conversation authorization; reload the orchestrator'); END;
          PRAGMA user_version=2;
        `);
      });
    } catch (error) { this.db.close(); this.db = null; throw error; }
  }

  close() { if (this.db) { this.db.close(); this.db = null; } }
  _tx(fn) {
    check(this.db, 'TaskStore is closed');
    this.db.exec('BEGIN IMMEDIATE');
    try { const value = fn(); this.db.exec('COMMIT'); return value; }
    catch (error) { try { this.db.exec('ROLLBACK'); } catch { /* Preserve the original error. */ } throw error; }
  }
  _decode(row) {
    if (!row) return null;
    const task = { ...row };
    for (const field of ['dependsOn', 'allowedPaths', 'acceptance', 'result', 'receipt', 'evidence']) {
      task[field] = row[field] === null ? null : JSON.parse(row[field]);
    }
    task.requested = { model: task.requestedModel, mode: task.requestedMode, effort: task.requestedEffort };
    return task;
  }
  _task(id) {
    const task = this._decode(this.db.prepare('SELECT * FROM tasks WHERE id=?').get(id));
    check(task, 'Unknown task'); return task;
  }
  _tasks(jobId) { return this.db.prepare('SELECT * FROM tasks WHERE jobId=? ORDER BY position').all(jobId).map(row => this._decode(row)); }
  _job(id) { const job = this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id); check(job, 'Unknown job'); return { ...job }; }
  _event(jobId, taskId, type, payload = {}) {
    // Callers supply structural metadata only, never contract text or worker tokens.
    this.db.prepare('INSERT INTO events(jobId,taskId,type,at,payload) VALUES(?,?,?,?,?)')
      .run(jobId, taskId, type, Date.now(), JSON.stringify(payload));
  }
  _update(task, fields, type, payload = {}) {
    const now = Date.now(), entries = Object.entries({ ...fields, updatedAt: now, revision: task.revision + 1 });
    this.db.prepare(`UPDATE tasks SET ${entries.map(([key]) => `${key}=?`).join(',')} WHERE id=?`)
      .run(...entries.map(([, value]) => value), task.id);
    this.db.prepare('UPDATE jobs SET updatedAt=? WHERE id=?').run(now, task.jobId);
    this._event(task.jobId, task.id, type, payload);
    return this._task(task.id);
  }
  _running(id, token) {
    const task = this._task(id);
    check(task.status === 'running' && typeof token === 'string' && token && task.token === token, 'Stale token or task is not running');
    check(task.leaseUntil > Date.now(), 'Worker lease expired; reconcile required');
    return task;
  }
  _live(task) { return task.workerPid !== null && processIdentity(task.workerPid) === task.workerIdentity; }
  _reservations() {
    return this.db.prepare('SELECT * FROM tasks WHERE status IN (\'running\',\'review\',\'failed\',\'interrupted\',\'cancelled\')')
      .all().map(row => this._decode(row)).filter(task => RESERVED.has(task.status) || this._live(task));
  }
  _blockers(task, tasks, reservations) {
    const blockers = task.dependsOn.flatMap(key => {
      const dependency = tasks.find(candidate => candidate.key === key);
      return dependency?.status === 'accepted' ? [] : [{ type: 'dependency', key, status: dependency?.status ?? 'missing' }];
    });
    try { assertWorkerAuthorization(task, this._job(task.jobId).scope); }
    catch { blockers.push({ type: 'execution-mode', reason: 'Fast authorization missing or revoked; recreate this task in normal mode' }); }
    if (task.attempts >= task.maxAttempts) blockers.push({ type: 'attempts', maxAttempts: task.maxAttempts });
    for (const reservation of reservations) {
      if (reservation.id !== task.id && task.allowedPaths.some(path => reservation.allowedPaths.some(other => pathsOverlap(path, other)))) {
        blockers.push({ type: 'reservation', taskId: reservation.id, jobId: reservation.jobId, key: reservation.key });
      }
    }
    return blockers;
  }
  _getJob(id, reservations = this._reservations()) {
    const job = this._job(id), tasks = this._tasks(id);
    const counts = { total: tasks.length, pending: 0, ready: 0, running: 0, review: 0, accepted: 0, failed: 0, interrupted: 0, cancelled: 0 };
    for (const task of tasks) {
      counts[task.status]++;
      task.cwd = job.cwd;
      task.blockers = task.status === 'pending' ? this._blockers(task, tasks, reservations) : [];
      if (task.status === 'pending' && !task.blockers.length && !job.cancelledAt) counts.ready++;
    }
    const status = counts.accepted === tasks.length ? 'completed' : job.cancelledAt ? 'cancelled'
      : counts.running ? 'running' : counts.review ? 'review' : counts.failed || counts.interrupted ? 'interrupted'
        : counts.cancelled === tasks.length ? 'cancelled' : 'pending';
    return { ...job, status, counts, tasks };
  }

  createJob(input) {
    check(input && typeof input === 'object', 'Invalid job');
    const objective = string(input.objective, 'objective', 8000), cwd = canonicalWorkspace(input.cwd);
    check(Array.isArray(input.tasks) && input.tasks.length >= 1 && input.tasks.length <= 32, 'A job requires 1..32 tasks');
    const scope = input.sessionId === undefined ? null : createHash('sha256').update(string(input.sessionId, 'sessionId', 32_768)).digest('hex');
    const keys = new Set();
    const tasks = input.tasks.map((item, position) => {
      check(item && typeof item === 'object', 'Invalid task');
      const key = string(item.id, 'task key', 64).trim();
      check(!keys.has(key), 'Duplicate task key'); keys.add(key);
      const dependsOn = strings(item.dependsOn ?? [], 'dependsOn', 32, 64).map(key => key.trim());
      check(new Set(dependsOn).size === dependsOn.length, 'Duplicate dependency');
      const worker = selectWorker(item, scope);
      return { id: randomUUID(), key, position, title: string(item.title ?? key, 'title', 512),
        prompt: string(item.prompt, 'prompt', 32_000), context: string(item.context ?? '', 'context', 64_000, true),
        dependsOn, allowedPaths: canonicalPaths(cwd, item.allowedPaths ?? []),
        acceptance: strings(item.acceptance, 'acceptance', 12, 2000, true), ...worker };
    });
    const visited = new Set(), visiting = new Set(), byKey = new Map(tasks.map(task => [task.key, task]));
    const visit = key => {
      check(byKey.has(key), 'Unknown dependency'); check(!visiting.has(key), 'Dependency cycle');
      if (visited.has(key)) return;
      visiting.add(key); for (const dependency of byKey.get(key).dependsOn) visit(dependency);
      visiting.delete(key); visited.add(key);
    };
    for (const task of tasks) visit(task.key);
    return this._tx(() => {
      const id = randomUUID(), now = Date.now();
      this.db.prepare('INSERT INTO jobs(id,objective,cwd,scope,createdAt,updatedAt) VALUES(?,?,?,?,?,?)').run(id, objective, cwd, scope, now, now);
      const insert = this.db.prepare(`INSERT INTO tasks(id,jobId,key,position,title,prompt,context,dependsOn,allowedPaths,acceptance,
        requestedModel,requestedMode,requestedEffort,status,createdAt,updatedAt,fastAuthorization,selectionReason) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
      for (const task of tasks) insert.run(task.id, id, task.key, task.position, task.title, task.prompt, task.context,
        JSON.stringify(task.dependsOn), JSON.stringify(task.allowedPaths), JSON.stringify(task.acceptance),
        task.model, task.mode, task.effort, 'pending', now, now, task.fastAuthorization, task.selectionReason);
      this._event(id, null, 'job.created', { taskCount: tasks.length });
      return this._getJob(id);
    });
  }

  getJob(id) { return this._tx(() => this._getJob(id)); }
  listJobs({ cwd, limit = 30 } = {}) {
    check(Number.isInteger(limit) && limit > 0, 'Invalid job limit');
    const workspace = cwd === undefined ? null : canonicalWorkspace(cwd);
    return this._tx(() => {
      const reservations = this._reservations();
      const rows = workspace === null
        ? this.db.prepare('SELECT id FROM jobs ORDER BY createdAt DESC,id DESC LIMIT ?').all(Math.min(limit, 100))
        : this.db.prepare('SELECT id FROM jobs WHERE cwd=? ORDER BY createdAt DESC,id DESC LIMIT ?').all(workspace, Math.min(limit, 100));
      return rows.map(row => this._getJob(row.id, reservations));
    });
  }
  claimReady(jobId) {
    return this._tx(() => {
      const job = this._job(jobId);
      if (job.cancelledAt) return [];
      const tasks = this._tasks(jobId), reservations = this._reservations(), claimed = [];
      // A cancelled/failed process still occupies capacity until it actually exits.
      const occupying = this.db.prepare("SELECT * FROM tasks WHERE status='running' OR workerPid IS NOT NULL")
        .all().map(row => this._decode(row)).filter(task => task.status === 'running' || this._live(task));
      let slots = this.maxWorkers - occupying.length;
      for (const task of tasks) {
        if (slots <= 0) break;
        if (task.status !== 'pending' || this._blockers(task, tasks, reservations).length) continue;
        const claimedTask = this._update(task, { status: 'running', attempts: task.attempts + 1, token: randomUUID(),
          workerPid: null, workerIdentity: null, leaseUntil: Date.now() + LEASE, startedAt: Date.now(), completedAt: null },
        'task.claimed', { attempt: task.attempts + 1 });
        claimedTask.cwd = job.cwd; claimed.push(claimedTask); reservations.push(claimedTask); slots--;
      }
      return claimed;
    });
  }
  attachWorker(taskId, token, { pid, identity }) {
    string(identity, 'worker identity', 512);
    return this._tx(() => {
      const task = this._running(taskId, token);
      check(task.workerPid === null, 'Worker already attached');
      check(processIdentity(pid) === identity, 'Dead worker or mismatched identity');
      return this._update(task, { workerPid: pid, workerIdentity: identity }, 'worker.attached');
    });
  }
  heartbeat(taskId, token) {
    return this._tx(() => this._update(this._running(taskId, token), { leaseUntil: Date.now() + LEASE }, 'worker.heartbeat'));
  }
  complete(taskId, token, { result, receipt }) {
    const output = json(result, 'result', 262_144), proof = json(receipt, 'receipt', 65_536);
    return this._tx(() => this._update(this._running(taskId, token), { status: 'review', result: output, receipt: proof,
      completedAt: Date.now(), leaseUntil: null }, 'task.review'));
  }
  fail(taskId, token, { message, status = 'failed' }) {
    string(message, 'failure message', 8000);
    check(['failed', 'interrupted'].includes(status), 'Invalid failure status');
    return this._tx(() => this._update(this._running(taskId, token), { status, lastError: message, token: null,
      leaseUntil: null, completedAt: Date.now() }, `task.${status}`));
  }
  accept(taskId, { evidence }) {
    const proof = JSON.stringify(strings(evidence, 'evidence', 12, 2000, true));
    return this._tx(() => {
      const task = this._task(taskId); check(task.status === 'review', 'Only review drafts can be accepted');
      check(!this._live(task), 'Wait for worker cleanup before accepting');
      return this._update(task, { status: 'accepted', evidence: proof, token: null, workerPid: null,
        workerIdentity: null, leaseUntil: null, acceptedAt: Date.now() }, 'task.accepted', { evidenceCount: evidence.length });
    });
  }
  retry(taskId, { reason, prompt }) {
    string(reason, 'retry reason', 2000); string(prompt, 'changed prompt', 32_000);
    return this._tx(() => {
      const task = this._task(taskId);
      check(['failed', 'interrupted'].includes(task.status), 'Only failed or interrupted tasks can be retried');
      check(!this._job(task.jobId).cancelledAt && task.attempts < task.maxAttempts, 'Retry exhausted or job cancelled');
      check(prompt.trim() !== task.prompt.trim(), 'Retry requires a changed prompt');
      check(!this._live(task), 'Previous worker must stop before retry');
      return this._update(task, { status: 'pending', prompt, retryReason: reason, lastError: null, token: null,
        workerPid: null, workerIdentity: null, leaseUntil: null }, 'task.retry', { attempt: task.attempts + 1 });
    });
  }
  reject(taskId, { reason, prompt }) {
    string(reason, 'revision reason', 2000); string(prompt, 'changed prompt', 32_000);
    return this._tx(() => {
      const task = this._task(taskId);
      check(task.status === 'review', 'Only review drafts can be rejected');
      check(!this._live(task), 'Wait for the worker to exit before rejecting');
      check(prompt.trim() !== task.prompt.trim(), 'Revision requires a changed prompt');
      const exhausted = task.attempts >= task.maxAttempts;
      return this._update(task, { status: exhausted ? 'failed' : 'pending', prompt,
        retryReason: reason, lastError: exhausted ? 'Revision attempts exhausted' : null,
        token: null, workerPid: null, workerIdentity: null, leaseUntil: null }, 'task.rejected',
      { attempt: task.attempts, exhausted });
    });
  }
  cancelJob(jobId) {
    return this._tx(() => {
      this._job(jobId);
      const workers = [];
      for (const task of this._tasks(jobId)) {
        if (task.status === 'accepted') continue;
        if (task.workerPid !== null) workers.push({ pid: task.workerPid, identity: task.workerIdentity, taskId: task.id });
        if (task.status !== 'cancelled') this._update(task, { status: 'cancelled', token: null,
          leaseUntil: null, completedAt: Date.now() }, 'task.cancelled');
      }
      const now = Date.now();
      this.db.prepare('UPDATE jobs SET cancelledAt=coalesce(cancelledAt,?),updatedAt=? WHERE id=?').run(now, now, jobId);
      this._event(jobId, null, 'job.cancelled');
      return { job: this._getJob(jobId), workers };
    });
  }
  reconcile() {
    return this._tx(() => {
      const interrupted = [], workers = [], now = Date.now();
      const tasks = this.db.prepare("SELECT * FROM tasks WHERE status='running'").all().map(row => this._decode(row));
      for (const task of tasks) {
        const expired = task.leaseUntil === null || task.leaseUntil <= now;
        if (!expired && (task.workerPid === null || this._live(task))) continue;
        if (task.workerPid !== null) workers.push({ pid: task.workerPid, identity: task.workerIdentity, taskId: task.id });
        interrupted.push(this._update(task, { status: 'interrupted', token: null, leaseUntil: null,
          completedAt: now, lastError: expired ? 'Worker lease expired' : 'Worker exited or process identity changed' },
        'task.interrupted', { cause: expired ? 'lease' : 'process' }));
      }
      // Repeat cancellation information until residual workers have stopped.
      for (const task of this._reservations()) {
        if (TERMINAL.has(task.status) && !workers.some(worker => worker.taskId === task.id)) {
          workers.push({ pid: task.workerPid, identity: task.workerIdentity, taskId: task.id });
        }
      }
      return { interrupted, workers };
    });
  }
  events(jobId) {
    return this._tx(() => {
      this._job(jobId);
      return this.db.prepare('SELECT * FROM events WHERE jobId=? ORDER BY id').all(jobId)
        .map(row => ({ ...row, payload: JSON.parse(row.payload) }));
    });
  }
}
