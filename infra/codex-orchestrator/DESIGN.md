# Decisões de arquitetura — 2026-10-09

## Referências primárias consultadas

| Referência | Padrão adotado | Aplicação local |
| --- | --- | --- |
| [OpenAI Agents: multi-agent](https://openai.github.io/openai-agents-js/guides/multi-agent/) | Coordenador mantém a conversa e reúne especialistas | Sol planeja, Luna propõe, coordenador integra |
| [LangGraph: persistence](https://docs.langchain.com/oss/javascript/langgraph/persistence) | Persistência para recuperar fluxos após interrupção | SQLite transacional, leases, revisão e retomada explícita |
| [CrewAI Flows](https://docs.crewai.com/v1.15.26/en/concepts/flows) | Estado explícito, fluxo controlado e recuperação | DAG validado, estados definidos e aceite antes de liberar dependências |

Esses padrões orientaram uma implementação própria em Node, integrada ao Codex
nativo. Nenhum desses projetos foi usado como dependência de execução ou teve
código transplantado. A escolha evita adicionar serviços/containers ao usuário.
Não foi feita comparação exaustiva de produtos nem medição de superioridade.

## Papéis e prioridade

O perfil é uma configuração do operador, autorizada pelo usuário, não uma palavra
detectada no prompt. `sol-luna` usa Sol para coordenar engenharia, Luna/max/normal para propostas
delimitadas e mantém a auditoria Sol/low. Tarefas triviais seguem diretas em Luna.
O nome legado astra-sol-fast é normalizado para sol-luna. Comandos explícitos iniciais de modelo
e esforço têm prioridade. Modo normal é padrão de ambos. MODO FAST explícito é a única origem da
permissão por conversa; o worker exige mode=fast e sessionId real. Estado anterior
do cliente não é autorização. SQLite schema 2 impede inserts/claims fast de MCPs
antigos sem autorização; o executor revalida a permissão no início da inferência.
MODO NORMAL bloqueia fast pendente; não modifica uma execução já enviada.

Uma política compartilhada no classifier propõe a decisão e uma chamada ao auditor
a confirma. A seleção obrigatória do perfil já entra no contrato de auditoria;
não é apenas uma substituição de banner depois de auditar outro modelo.

## Persistência e entrega

Uma tarefa tem contrato, dependências, escopo proposto, aceite, tentativa e token
de claim. SQLite `BEGIN IMMEDIATE` serializa claims entre clientes. Reservas de
caminhos sobrepostos continuam durante revisão. Slots incluem processos vivos
de tarefas canceladas/falhadas até encerramento real.

Resultados são propostas. O coordenador usa suas ferramentas nativas para
integrar e confirmar o aceite com evidência. Assim, um MCP auxiliar não contorna
aprovações ou escreve em nome do usuário. Dependências nunca avançam apenas
porque o worker retornou um texto.

O executor separado sobrevive a recarga de MCP. O worker valida seu token e a
identidade anexada antes de iniciar Codex; launcher morto antes do attach deixa
um processo aguardando, que encerra sem iniciar inferência. Reconciliação detecta
leases vencidas/PIDs alterados e não repete resultados incertos automaticamente.

## Escopo e limites reais

- Dois workers gerenciados entre jobs/clientes; não há contabilização de agentes
  externos iniciados fora deste runtime.
- Duas tentativas, revisão obrigatória, prazo de dez minutos e saída limitada.
- Native read-only sandbox e MCPs desabilitados. Escopo de paths é contrato de
  propostas, não confinamento de leitura.
- Receipts separam requested, accepted e confirmação disponível. Ausência de
  metadados de billing não vira confirmação de fast.
- Identidade Linux inclui start time. PID portável sem identidade verificável não
  é sinalizado como se houvesse garantia contra reutilização.
- Painel somente leitura em loopback, sem credenciais, comandos ou mutações HTTP.
- Rollout por release validado e ponteiro atômico; clientes antigos precisam
  recarregar uma vez. Instalação não comprova carregamento em UI aberta.

## Auditoria inicial da versão 2.0 (histórico)

O Astra revisou arquitetura e armazenamento e identificou quatro riscos úteis:
slots liberados antes de processos terminarem, ausência de devolução de drafts,
exposição de contratos internos e janela de spawn/attach. A integração corrigiu
esses pontos e recebeu uma segunda revisão parcial de executor/installer. Essa
revisão apontou rollback incompleto e afirmação forte demais sobre fast; ambos
foram ajustados. O Astra atingiu a quota antes de concluir a segunda revisão;
ela não deve ser apresentada como uma auditoria final completa.
