#!/usr/bin/env node
import http from 'node:http';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { readConfig } from './executor.mjs';
import { credentials } from './connection.mjs';
import { MODELS } from './models.mjs';
import { setTimeout as delay } from 'node:timers/promises';
import { guardResponseStream } from './response-stream.mjs';

const config = readConfig();
const port = Number(new URL(config.gatewayUrl).port);
const upstream = new URL(config.fccUrl);
if (upstream.hostname !== '127.0.0.1' || upstream.protocol !== 'http:') throw new Error('FCC upstream must be loopback');
const respond = (res, status, message) => {
  if (!res.headersSent) { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message } })); }
  else res.destroy();
};
const nextRequest = new Map();
// Respect the anonymous lane before sending each new request; never repeat a
// failed generation or switch providers. Capacity can still be lower upstream.
async function pace(model, signal) {
  const now = Date.now(), start = Math.max(now, nextRequest.get(model) ?? now);
  if (start - now > 90000) throw new Error('queue-full');
  nextRequest.set(model, start + (model.startsWith('nvidia_nim/') ? 1600 : 31000));
  if (start > now) await delay(start - now, undefined, { signal });
}
const server = http.createServer(async (req, res) => {
  const controller = new AbortController();
  res.on('close', () => { if (!res.writableFinished) controller.abort(); });
  const timer = setTimeout(() => controller.abort(), 600000);
  try {
    if (req.method === 'GET' && req.url === '/health') { res.end('ok'); return; }
    const auth = credentials(config);
    if (req.headers.authorization !== `Bearer ${auth.token}`) { respond(res, 401, 'FCC proxy authentication required'); return; }
    const pathname = new URL(req.url, config.gatewayUrl).pathname;
    if (!((req.method === 'POST' && pathname === '/v1/responses') || (req.method === 'GET' && pathname === '/v1/models'))) {
      respond(res, 404, 'Endpoint unavailable in the independent FCC gateway'); return;
    }
    let body;
    if (req.method === 'POST') {
      let size = 0; const chunks = [];
      for await (const chunk of req) { size += chunk.length; if (size > 16 * 1024 * 1024) throw new Error('payload-size'); chunks.push(chunk); }
      const data = JSON.parse(Buffer.concat(chunks).toString());
      if (!MODELS.includes(data.model)) { respond(res, 400, 'Model blocked: only configured FCC models are allowed; GPT has no fallback'); return; }
      if (data.model.startsWith('nvidia_nim/') && !auth.nvidiaConfigured) { respond(res, 503, 'Connect NVIDIA in FCC or explicitly select an OVH Qwen model; no fallback'); return; }
      await pace(data.model, controller.signal);
      body = JSON.stringify(data);
    }
    const response = await fetch(new URL(req.url, upstream), { method: req.method,
      headers: { authorization: `Bearer ${auth.token}`, 'content-type': 'application/json' }, body, signal: controller.signal });
    if (req.method === 'GET' && response.ok) {
      const data = await response.json();
      data.data = data.data.filter(item => MODELS.includes(item.provider_model_ref) && MODELS.includes(item.id));
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); return;
    }
    res.writeHead(response.status, { 'content-type': response.headers.get('content-type') ?? 'application/json', 'cache-control': 'no-store' });
    if (response.body) {
      const stream = response.ok && response.headers.get('content-type')?.includes('text/event-stream')
        ? Readable.from(guardResponseStream(response.body)) : Readable.fromWeb(response.body);
      await pipeline(stream, res);
    } else res.end();
  } catch { respond(res, 502, 'FCC gateway unavailable or request invalid; no other provider was called'); }
  finally { clearTimeout(timer); }
});
server.listen(port, '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.close(); server.closeAllConnections(); });
