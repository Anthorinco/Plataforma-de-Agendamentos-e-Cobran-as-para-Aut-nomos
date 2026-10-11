const commands = new Set(['agents', 'exec', 'e', 'review', 'login', 'logout', 'mcp', 'plugin', 'app-server', 'remote-control', 'completion', 'update', 'doctor', 'sandbox', 'debug', 'apply', 'a', 'resume', 'queue', 'archive', 'delete', 'migrate-rollouts', 'unarchive', 'fork', 'cloud', 'exec-server', 'features', 'help']);
const aliases = { '-c': '--config', '-C': '--cd', '-m': '--model', '-p': '--profile', '-s': '--sandbox', '-a': '--ask-for-approval', '-i': '--image', '-o': '--output-last-message' };
const values = new Set(['--config', '--cd', '--model', '--profile', '--sandbox', '--ask-for-approval', '--image', '--output-last-message', '--enable', '--disable', '--remote', '--remote-auth-token-env', '--add-dir', '--color', '--output-schema', '--thread-source', '--base', '--commit', '--title', '--local-provider', '--listen', '--code-mode-host', '--ws-auth', '--ws-token-file', '--ws-token-sha256', '--ws-shared-secret-file', '--ws-issuer', '--ws-audience', '--ws-max-clock-skew-seconds']);

export function parseInvocation(args) {
  const options = [], positionals = [];
  let literal = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!literal && arg === '--') { literal = true; continue; }
    if (!literal && arg.startsWith('-') && arg !== '-') {
      let [name, ...parts] = arg.split('=');
      let value = parts.length ? parts.join('=') : undefined;
      if (arg.length > 2 && aliases[arg.slice(0, 2)]) { name = arg.slice(0, 2); value = arg.slice(2); }
      name = aliases[name] ?? name;
      if (values.has(name) && value === undefined) value = args[++i];
      options.push({ name, value });
      continue;
    }
    positionals.push({ value: arg, index: i });
  }
  const first = positionals[0];
  const command = first && commands.has(first.value) ? first.value : undefined;
  return { command: command === 'e' ? 'exec' : command, commandIndex: command ? first.index : -1,
    positionals: command ? positionals.slice(1) : positionals, options,
    help: options.some(option => ['--help', '-h', '--version', '-V'].includes(option.name)) || command === 'help' };
}

export function serverOverrides(invocation) {
  return invocation.options.filter(({ name }) => ['--config', '--enable', '--disable'].includes(name))
    .flatMap(({ name, value }) => [name, value]);
}
