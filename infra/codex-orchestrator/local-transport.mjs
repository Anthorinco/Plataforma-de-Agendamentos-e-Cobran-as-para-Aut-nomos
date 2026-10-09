import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { mkdtempSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const root = dirname(fileURLToPath(import.meta.url));

// Unix socket permissions keep the transport local to this user. Each connection
// owns a stdio router; closing it closes its backend and pending audits.
export async function openLocalTransport(overrides = [], onFailure = () => {}) {
  const temporary = mkdtempSync(join(tmpdir(), 'codex-economic-'));
  const socketPath = join(temporary, 'rpc.sock');
  const server = createServer((_, response) => { response.writeHead(404); response.end(); });
  const websocket = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 * 1024 });
  const backends = new Set();
  let closed = false;
  server.on('upgrade', (request, socket, head) => {
    if (request.headers.origin) { socket.destroy(); return; }
    websocket.handleUpgrade(request, socket, head, connection => websocket.emit('connection', connection));
  });
  websocket.on('connection', connection => {
    const child = spawn(process.execPath, [join(root, 'proxy.mjs'), ...overrides, 'app-server', '--listen', 'stdio://'],
      { stdio: ['pipe', 'pipe', 'inherit'], env: process.env });
    backends.add(child);
    connection.on('message', (message, binary) => {
      if (binary) { connection.close(1003); return; }
      try { JSON.parse(message.toString()); } catch { connection.close(1007); return; }
      if (!child.stdin.write(message.toString() + '\n')) connection.pause();
    });
    child.stdin.on('drain', () => connection.resume());
    child.stdin.on('error', () => connection.close(1011));
    const lines = createInterface({ input: child.stdout });
    lines.on('line', line => {
      if (connection.readyState !== WebSocket.OPEN) return;
      child.stdout.pause();
      connection.send(line, error => { if (error) connection.close(1011); else child.stdout.resume(); });
    });
    const stop = () => { if (child.exitCode === null) child.kill('SIGTERM'); };
    connection.on('close', stop);
    connection.on('error', stop);
    child.on('error', () => { onFailure(); connection.close(1011); });
    child.on('close', code => { backends.delete(child); if (code && !closed) onFailure(); connection.close(); });
  });
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(socketPath, resolve); });
    chmodSync(socketPath, 0o600);
  } catch (error) { server.close(); rmSync(temporary, { recursive: true, force: true }); throw error; }
  return { endpoint: `unix://${socketPath}`, close() {
    if (closed) return;
    closed = true;
    for (const connection of websocket.clients) connection.terminate();
    for (const child of backends) child.kill('SIGTERM');
    websocket.close(); server.close(); rmSync(temporary, { recursive: true, force: true });
  } };
}
