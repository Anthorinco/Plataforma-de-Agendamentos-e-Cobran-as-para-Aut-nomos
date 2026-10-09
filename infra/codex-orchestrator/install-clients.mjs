import { existsSync, readFileSync, writeFileSync, chmodSync, renameSync, mkdirSync, symlinkSync, lstatSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { modify, applyEdits, parse } from 'jsonc-parser';

const rootArgument = process.argv.indexOf('--runtime-root');
const root = rootArgument >= 0 ? process.argv[rootArgument + 1] : dirname(fileURLToPath(import.meta.url)), userRoot = homedir();
const node = process.execPath;
const quote = value => `'${value.replaceAll("'", "'\\''")}'`;
function write(filename, contents, mode = 0o600) {
  mkdirSync(dirname(filename), { recursive: true });
  const temporary = `${filename}.${process.pid}.tmp`;
  writeFileSync(temporary, contents, { mode }); renameSync(temporary, filename);
}
if (process.argv.includes('--refresh-classifier')) {
  throw new Error('Use install.mjs na fonte versionada para atualizar classifier e runtime juntos.');
}
const wrappers = [['codex-vscode', '.vscode'], ['codex-vscode-oss', '.vscode-oss'], ['codex-cursor', '.cursor']];
for (const [name, editor] of process.argv.includes('--preserve-wrappers') ? [] : wrappers) {
  write(join(root, name), `#!/bin/sh\nexport CODEX_ECONOMIC_EDITOR=${quote(editor)}\nexec ${quote(node)} ${quote(join(root, 'editor-launcher.mjs'))} "$@"\n`, 0o755);
}
const command = join(userRoot, '.local', 'bin', 'codex');
mkdirSync(dirname(command), { recursive: true });
try { if (!lstatSync(command).isSymbolicLink()) throw new Error('Existing codex executable needs review; no replacement performed.'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (!existsSync(command)) symlinkSync(join(root, 'codex-wrapper'), command);

for (const [editor, wrapper] of [['Code', 'codex-vscode'], ['Code - OSS', 'codex-vscode-oss'], ['Cursor', 'codex-cursor']]) {
  const settings = join(userRoot, '.config', editor, 'User', 'settings.json');
  if (!existsSync(settings)) continue;
  const original = readFileSync(settings, 'utf8'), errors = [];
  parse(original, errors, { allowTrailingComma: true });
  if (errors.length) throw new Error(`Invalid settings.json for ${editor}; untouched.`);
  const updated = applyEdits(original, modify(original, ['chatgpt.cliExecutable'], join(root, wrapper),
    { formattingOptions: { insertSpaces: true, tabSize: 2 } }));
  write(settings, updated, 0o600);
  console.log(`${editor}: shared router configured.`);
}

const marker = '# codex-economic-path:start';
const pathBlock = `${marker}\ncase ":$PATH:" in\n  *":$HOME/.local/bin:"*) ;;\n  *) export PATH="$HOME/.local/bin:$PATH" ;;\nesac\n# codex-economic-path:end`;
for (const name of ['.zshenv', '.zshrc', '.bashrc', '.profile', '.bash_profile']) {
  const filename = join(userRoot, name);
  if (name === '.bash_profile' && !existsSync(filename)) continue;
  const original = existsSync(filename) ? readFileSync(filename, 'utf8') : '';
  if (!original.includes(marker)) write(filename, original.trimEnd() + '\n\n' + pathBlock + '\n', existsSync(filename) ? lstatSync(filename).mode & 0o777 : 0o644);
}

const toml = join(userRoot, '.codex', 'config.toml');
let contents = readFileSync(toml, 'utf8');
for (const name of ['decisionClassifier', 'smartRouter']) {
  const section = new RegExp(`(\\[mcp_servers\\.${name}\\]\\n)([\\s\\S]*?)(?=\\n\\[|$)`);
  contents = contents.replace(section, (full, heading, body) => heading + body.replace(/^args\s*=.*$/m, `args = ${JSON.stringify([join(root, 'current', 'classifier', 'dist', 'index.js')])}`));
}
const envSection = '[mcp_servers.decisionClassifier.env]';
const configKey = `CLASSIFIER_ORCHESTRATION_CONFIG = ${JSON.stringify(join(root, 'config.json'))}`;
if (contents.includes(envSection)) {
  const pattern = /(\[mcp_servers\.decisionClassifier\.env\]\n)([\s\S]*?)(?=\n\[|$)/;
  contents = contents.replace(pattern, (_, heading, body) => heading + (/^CLASSIFIER_ORCHESTRATION_CONFIG\s*=/m.test(body)
    ? body.replace(/^CLASSIFIER_ORCHESTRATION_CONFIG\s*=.*$/m, configKey) : body.trimEnd() + '\n' + configKey + '\n'));
} else contents += '\n' + envSection + '\n' + configKey + '\n';
const managed = `[mcp_servers.economicOrchestrator]\ncommand = ${JSON.stringify(node)}\nargs = ${JSON.stringify([join(root, 'current/mcp.mjs')])}\nenabled = true\nstartup_timeout_sec = 15\ntool_timeout_sec = 30\n\n[mcp_servers.economicOrchestrator.env]\nT3_ORCHESTRATOR_CONFIG = ${JSON.stringify(join(root, 'config.json'))}\n`;
contents = contents.replace(/\n?\[mcp_servers\.economicOrchestrator(?:\.env)?\]\n[\s\S]*?(?=\n\[|$)/g, '');
contents += '\n' + managed;
// Validate the complete candidate before replacing live Codex configuration.
// Python's TOML parser handles arrays and tables without regex approximations.
const validation = spawnSync('python3', ['-c', 'import sys,tomllib; tomllib.loads(sys.stdin.read())'],
  { input: contents, encoding: 'utf8' });
if (validation.error || validation.status !== 0) {
  throw new Error('Candidate config.toml is invalid; live Codex configuration was not replaced.');
}
write(toml, contents, 0o600);
chmodSync(join(root, 'codex-wrapper'), 0o755);
console.log('Terminal codex and classifier MCP use the global installation. Native /usr/bin/codex preserved.');
