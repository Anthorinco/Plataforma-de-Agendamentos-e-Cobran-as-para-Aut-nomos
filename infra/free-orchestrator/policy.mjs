import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const directory = dirname(fileURLToPath(import.meta.url));
export function executionHeader(decision) {
  const strategy = decision.strategy === 'bounded-delegation' ? 'delegação limitada' : 'direta';
  return `Effort: [${decision.effort}] | Model: [${decision.model}] | Mode: [${decision.mode}]\n\nFree Claude Code: ativo | Estratégia: ${strategy} | Auditor: ${decision.audit?.model ?? 'controle local'}/${decision.audit?.effort ?? 'nenhum'}\nWorkers: ${decision.worker?.model ?? 'FCC'} · sob demanda`;
}
export function runtimeInstructions(decision) {
  return `Este turno usa exclusivamente Free Claude Code, com seleção independente.
Esta decisão substitui recomendações de GPT em AGENTS.md e skills de roteamento.
Não chame decisionClassifier, economicOrchestrator, GPT, Gemini ou spawn_agent.
Use somente freeOrchestrator para workers. Auditoria e Prompt Master já ocorreram
no FCC: não repita a classificação nem abra uma segunda chamada para reescrever.
Use o prefixo e aviso exatos abaixo em respostas, sem afirmar workers executados.
Para JSON/schema mantenha o documento, pois o transporte publica o aviso separado.
Delegue até duas partes independentes úteis, com contexto curto, allowedPaths e
acceptance. Informe explicitamente model=${JSON.stringify(decision.worker?.model)}
para cada worker: mantenha a mesma família do provedor selecionado pelo usuário.
Workers retornam propostas read-only; você revisa e integra com suas
ferramentas. accept_task exige evidências reais. Nenhuma retomada ou troca de modelo
é automática após falha; preserve o pedido original e informe limites do provedor.
Mantenha permissões, restrições e controles explícitos do usuário. Não invente
economia, teste, fast ou gratuidade ilimitada. Formatos e memória do projeto permanecem
aplicáveis. Os níveis de esforço são pedidos ao provedor, não equivalência medida
com os níveis GPT. Um turno em andamento mantém seu modelo/esforço.
${executionHeader(decision)}\nSeleção: ${JSON.stringify(decision)}`;
}
export const agentOverrides = () => ['-c', 'features.multi_agent=false',
  '-c', `mcp_servers.freeOrchestrator.command=${JSON.stringify(process.execPath)}`,
  '-c', `mcp_servers.freeOrchestrator.args=${JSON.stringify([join(directory, 'mcp.mjs')])}`,
  '-c', 'mcp_servers.freeOrchestrator.enabled=true', '-c', 'mcp_servers.freeOrchestrator.tool_timeout_sec=30'];
