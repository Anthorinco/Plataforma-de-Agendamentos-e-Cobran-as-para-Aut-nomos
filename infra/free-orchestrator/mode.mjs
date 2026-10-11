import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readConfig } from './executor.mjs';
// Separate from the GPT classifier's conversation state.
export function resolveMode(threadId, command) {
  const config = readConfig();
  const directory = join(config.stateDirectory, 'modes'); mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (!threadId) return command ?? 'normal';
  const file = join(directory, `${createHash('sha256').update(threadId).digest('hex')}.json`);
  if (command) {
    const temporary = `${file}.${randomUUID()}`;
    writeFileSync(temporary, JSON.stringify({ mode: command }), { mode: 0o600 }); renameSync(temporary, file);
  }
  return command ?? (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).mode : 'normal');
}
