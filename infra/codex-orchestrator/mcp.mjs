#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { Engine, readConfig } from './executor.mjs';

const engine = new Engine(readConfig());
const properties = { jobId: { type: 'string' }, taskId: { type: 'string' } };
const schema = (extra, required) => ({ type: 'object', additionalProperties: false, properties: extra, required });
const tool = (name, description, inputSchema, readOnly = false) => ({ name, description, inputSchema,
  annotations: { readOnlyHint: readOnly, destructiveHint: false, openWorldHint: !readOnly } });
export const tools = [
  tool('create_job', 'Cria e inicia um plano persistente. Luna/max/normal por padrão; Sol coordena, integra e aceita. Até dois workers globais. Fast somente com autorização explícita da conversa.', schema({
    objective: { type: 'string', maxLength: 8000 }, cwd: { type: 'string' }, sessionId: { type: 'string' },
    tasks: { type: 'array', minItems: 1, maxItems: 32, items: schema({
      id: { type: 'string', maxLength: 64 }, title: { type: 'string' }, prompt: { type: 'string', maxLength: 32000 },
      context: { type: 'string', maxLength: 64000 }, dependsOn: { type: 'array', items: { type: 'string' } },
      allowedPaths: { type: 'array', items: { type: 'string' }, description: 'Caminhos relativos das propostas. [] para análise sem patches.' },
      acceptance: { type: 'array', minItems: 1, items: { type: 'string' } },
      model: { type: 'string', enum: ['gpt-6-luna', 'gpt-6.1-sol'], default: 'gpt-6-luna' },
      effort: { type: 'string', enum: ['low', 'medium', 'high', 'xhigh', 'max'], default: 'max' },
      mode: { type: 'string', enum: ['normal', 'fast'], default: 'normal', description: 'Fast exige MODO FAST registrado pelo classificador e sessionId real; nunca herda tier do coordenador.' },
      selectionReason: { type: 'string', maxLength: 2000, description: 'Obrigatório para worker Sol: explique a ambiguidade, lógica crítica ou pedido explícito.' },
    }, ['id', 'prompt', 'acceptance']) },
  }, ['objective', 'cwd', 'tasks'])),
  tool('dispatch', 'Inicia tarefas pending liberadas por dependências aceitas e reservas de caminhos.', schema({ jobId: properties.jobId }, ['jobId'])),
  tool('get_job', 'Estado, bloqueios, propostas e recibos. review exige integração pelo coordenador.', schema({ jobId: properties.jobId }, ['jobId']), true),
  tool('list_jobs', 'Lista planos recentes neste workspace sem contratos ou resultados extensos.', schema({ cwd: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 100 } }, []), true),
  tool('await_job', 'Aguarda mudança de estado por até 15 segundos, sem reiniciar tarefas.', schema({ jobId: properties.jobId, timeoutMs: { type: 'integer', minimum: 0, maximum: 15000 } }, ['jobId']), true),
  tool('accept_task', 'Marca resultado integrado e verificado como accepted. Exige evidências concretas; libera dependências.', schema({ taskId: properties.taskId, evidence: { type: 'array', minItems: 1, items: { type: 'string' } } }, ['taskId', 'evidence'])),
  tool('reject_task', 'Devolve draft review para correção com motivo e abordagem revisada. No máximo duas tentativas.', schema({ taskId: properties.taskId, reason: { type: 'string' }, prompt: { type: 'string' } }, ['taskId', 'reason', 'prompt'])),
  tool('retry_task', 'Retoma failed/interrupted apenas com motivo e prompt diferente; nunca reenvia automaticamente.', schema({ taskId: properties.taskId, reason: { type: 'string' }, prompt: { type: 'string' } }, ['taskId', 'reason', 'prompt'])),
  tool('resume_job', 'Reconcilia e inicia apenas pending elegíveis. Interrompidas exigem retry explícito.', schema({ jobId: properties.jobId }, ['jobId'])),
  tool('cancel_job', 'Cancela o plano e seus workers identificados; preserva tarefas já aceitas.', schema({ jobId: properties.jobId }, ['jobId'])),
];
const send = value => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...value }) + '\n');
async function call(name, a) {
  switch (name) {
    case 'create_job': { const job = engine.create(a); await engine.dispatch(job.id); return engine.status(job.id); }
    case 'dispatch': return engine.dispatch(a.jobId);
    case 'get_job': return engine.status(a.jobId);
    case 'list_jobs': return { jobs: engine.list(a) };
    case 'await_job': return engine.wait(a.jobId, a.timeoutMs ?? 15000);
    case 'accept_task': return engine.accept(a.taskId, a.evidence);
    case 'reject_task': return engine.reject(a.taskId, a);
    case 'retry_task': return engine.retry(a.taskId, a);
    case 'resume_job': return engine.resume(a.jobId);
    case 'cancel_job': return engine.cancel(a.jobId);
    default: throw new Error('Unknown tool');
  }
}
const input = createInterface({ input: process.stdin });
let pending = 0, closing = false;
const close = () => { if (closing && !pending) engine.close(); };
input.on('line', async line => {
  let request;
  try { request = JSON.parse(line); } catch { send({ id: null, error: { code: -32700, message: 'Invalid JSON' } }); return; }
  if (request.id === undefined) return;
  pending++;
  try {
    let result;
    switch (request.method) {
      case 'initialize': result = { protocolVersion: request.params?.protocolVersion ?? '2024-11-05',
        capabilities: { tools: {} }, serverInfo: { name: 'codex-economic-orchestrator', version: '2.2.0' } }; break;
      case 'ping': result = {}; break;
      case 'tools/list': result = { tools }; break;
      case 'tools/call': {
        try { const value = await call(request.params?.name, request.params?.arguments ?? {});
          result = { content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value };
        } catch (error) { result = { isError: true, content: [{ type: 'text', text: error.message }] }; }
        break;
      }
      default: send({ id: request.id, error: { code: -32601, message: 'Unknown method' } }); return;
    }
    send({ id: request.id, result });
  } finally { pending--; close(); }
});
input.on('close', () => { closing = true; close(); });
