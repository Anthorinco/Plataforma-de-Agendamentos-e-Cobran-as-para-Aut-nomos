#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { runGemini, inspectGemini } from './gemini-acp.mjs';

const jobs = new Map();
const tools = [{
  name: 'delegate_gemini_flash',
  description: 'Delegate bounded extraction, summaries, documentation, static analysis or noncritical code suggestions to Gemini Flash 3.8 through the existing Antigravity subscription. Supply relevant text; the worker has no workspace tools. Use low for mechanical work, medium for analysis, high for difficult independent reasoning. Codex reviews and integrates the result. No automatic fallback.',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  inputSchema: { type: 'object', additionalProperties: false, properties: {
    prompt: { type: 'string', minLength: 1, maxLength: 32000 },
    effort: { type: 'string', enum: ['low', 'medium', 'high'], default: 'low' },
  }, required: ['prompt'] },
}, {
  name: 'gemini_flash_status',
  description: 'Verify the signed-in Antigravity account and advertised Gemini Flash 3.8 levels without sending an inference prompt.',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  inputSchema: { type: 'object', additionalProperties: false, properties: {} },
}];
const emit = message => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
const result = (id, value) => emit({ id, result: value });

async function handle(message) {
  const { id, method, params = {} } = message;
  if (method === 'notifications/cancelled') { jobs.get(params.requestId)?.abort(); return; }
  if (id === undefined) return;
  if (method === 'initialize') return result(id, {
    protocolVersion: params.protocolVersion ?? '2024-11-05',
    capabilities: { tools: {} }, serverInfo: { name: 't3-gemini-flash-worker', version: '1.0.0' },
  });
  if (method === 'ping') return result(id, {});
  if (method === 'tools/list') return result(id, { tools });
  if (method !== 'tools/call') return emit({ id, error: { code: -32601, message: 'Method not found' } });
  if (jobs.size >= 2) return result(id, { isError: true, content: [{ type: 'text', text: 'Limite de duas consultas Gemini simultâneas atingido.' }] });
  const abort = new AbortController();
  jobs.set(id, abort);
  try {
    let value;
    if (params.name === 'gemini_flash_status') value = await inspectGemini({ signal: abort.signal });
    else if (params.name === 'delegate_gemini_flash') {
      const args = params.arguments ?? {};
      if (Object.keys(args).some(key => !['prompt', 'effort'].includes(key))) throw new Error('Parâmetro não permitido.');
      if (typeof args.prompt !== 'string' || !args.prompt.trim() || args.prompt.length > 32000) throw new Error('Forneça texto não vazio de até 32000 caracteres.');
      if (args.effort !== undefined && !['low', 'medium', 'high'].includes(args.effort)) throw new Error('Gemini aceita low, medium ou high.');
      value = await runGemini({ prompt: args.prompt, effort: args.effort ?? 'low', signal: abort.signal });
    } else throw new Error('Ferramenta desconhecida.');
    result(id, { content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value });
  } catch (error) {
    result(id, { isError: true, content: [{ type: 'text', text: error.message }] });
  } finally { jobs.delete(id); }
}

const input = createInterface({ input: process.stdin });
input.on('line', line => {
  let message;
  try { message = JSON.parse(line); }
  catch { emit({ id: null, error: { code: -32700, message: 'Invalid JSON' } }); return; }
  if (!message || typeof message !== 'object' || Array.isArray(message)) {
    emit({ id: null, error: { code: -32600, message: 'Invalid request' } }); return;
  }
  void handle(message).catch(() => emit({ id: message.id ?? null, error: { code: -32603, message: 'Worker protocol error' } }));
});
const stop = () => { for (const abort of jobs.values()) abort.abort(); };
input.on('close', stop);
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { stop(); input.close(); process.stdin.pause(); });
process.stdout.on('error', stop);
