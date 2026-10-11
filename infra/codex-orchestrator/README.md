# Codex Orquestração 2.2

Perfil instalado: **Sol coordena → Luna/max/normal trabalha → Sol revisa e integra**.
O classificador compartilhado 1.6.0 mantém o auditor **GPT-6.1 Sol/low**.

Prompt Master 1.8 adaptado prepara um `executionBrief` na mesma chamada do auditor,
antes da execução. O proxy anexa o brief ao contexto adicional e mantém o prompt
original intacto, incluindo controles de modelo, esforço e modo. O brief é auxiliar:
não amplia escopo ou permissões e não é reaplicado ao orientar um turno em andamento.
A skill MIT, licença e referência upstream são instaladas junto ao runtime.
No terminal, `codex exec` também recebe essa preparação como contexto auxiliar,
na mesma chamada do auditor e sem substituir o pedido original.

O fluxo independente [Free Claude Code](../free-orchestrator/README.md) usa seu
próprio auditor gratuito, home e estado. A seleção principal neste perfil permanece
GPT; os textos auxiliares do T3 são configurados separadamente para FCC.

## Uso diário

Abra T3, Codex CLI ou a extensão Codex e envie a tarefa normalmente. O runtime
escolhe esforço e estratégia pelo pedido. No perfil `sol-luna`, Sol coordena engenharia e revisa propostas.
Perguntas simples e documentação mecânica são resolvidas diretamente em Luna. Para implementação/investigação delimitável,
o coordenador cria tarefas no MCP `economicOrchestrator`, acompanha propostas,
integra mudanças com suas ferramentas e registra o aceite. Conversas simples
podem ser resolvidas diretamente.

Antes da saída, o cliente recebe modelo/esforço/modo, estratégia, auditor e papel
do workhorse. O anúncio da estratégia não afirma que um worker já iniciou.
Os recibos das tarefas mostram execução real e distinguem parâmetros solicitados,
metadados confirmados e consumo observado. O modo do coordenador começa em
`normal`, assim como os workers; somente `MODO FAST` explícito autoriza fast.
Workers permanecem normais por padrão. Para pedir fast, o coordenador informa
`mode=fast` e o `sessionId` real com autorização registrada; `MODO NORMAL` revoga.
Nem perfil, esforço max, urgência, modo anterior do cliente ou exemplos ativam fast.
Estados antigos de modo sem origem comprovada do comando são tratados como normal;
se desejar fast novamente, envie `MODO FAST`.

```sh
t3-orchestrator dashboard       # abre servidor de leitura; imprime URL local
t3-orchestrator jobs            # planos recentes
t3-orchestrator inspect JOB_ID  # resultados, bloqueios e recibos
t3-orchestrator resume JOB_ID   # recupera estado e inicia pending elegíveis
t3-orchestrator cancel JOB_ID   # cancela só processos pertencentes ao plano
t3-orchestrator doctor          # versão instalada e processos com recibos
```

`dashboard` permanece aberto até Ctrl+C. A interface em `127.0.0.1` não inicia
comandos nem aplica propostas. Os clientes já abertos antes da instalação precisam
recarregar uma vez; novos processos carregam a versão instalada. No VS Code use
`Developer: Reload Window`; no CLI abra uma sessão nova; no T3 reinicie o cliente
quando não houver outra tarefa em execução.

Overrides no início da mensagem têm prioridade sobre o perfil:

```text
/model sol /effort xhigh Continue a implementação.
MODO FAST: Revise a arquitetura.
MODO NORMAL: Continue.
```

Falhas de quota/modelo/tier são explícitas. Nenhum modelo substituto é enviado
automaticamente. O coordenador diagnostica a falha e propõe uma alternativa concreta;
nenhum worker é trocado automaticamente só por atingir uma quota.

## Execução e retomada

```mermaid
flowchart LR
  P[Pedido] --> A[Auditor Sol/low: seleção]
  A --> C[Sol: plano e coordenação]
  C --> Q[Fila persistente]
  Q --> W[Luna/max/normal: proposta]
  W --> R[Revisão pelo coordenador]
  R --> I[Integração com ferramentas nativas]
  I --> E[Aceite com evidência]
  E --> D[Libera dependências]
  D --> Q
```

Há uma auditoria compartilhada por envio, sem segunda chamada
ao classificador dentro daquele turno. Workers recebem o contrato do coordenador
e não repetem essa auditoria.

SQLite privado, WAL e transações serializam os claims. O limite de **dois workers
gerenciados** vale entre clientes/jobs, inclusive enquanto um processo cancelado
ainda vive. Reservas de caminhos duram até revisão/aceite e evitam propostas
concorrentes para o mesmo escopo. Dependências exigem `accepted`, não apenas
`review` ou processo concluído.

Estados: `pending → running → review → accepted`. Falhas, cancelamentos e
interrupções são explícitos. A retomada não reenvia tarefas de resultado incerto.
`retry_task` exige motivo e prompt alterado; `reject_task` devolve uma proposta
inadequada para correção. No máximo duas tentativas por tarefa.

Workers usam o binário nativo; o padrão é Luna/max e tier `default` (normal).
Para extração mecânica, esforços menores evitam raciocínio desnecessário. Um
worker Sol exige `selectionReason` concreto: ambiguidade, lógica crítica ou pedido
do usuário. O catálogo deve confirmar modelo/esforço; suporte a fast só é exigido
quando fast foi autorizado e solicitado. O executor não troca modelos sozinho.
SQLite rejeita criação/claim fast sem autorização, inclusive de MCPs antigos.
Sandbox `read-only`, MCPs desabilitados e delegação recursiva desativada mantêm
as alterações no coordenador. **allowedPaths limita propostas e reservas;
não impede leitura de outros arquivos do workspace.** Os workers devolvem
`summary`, `patches`, `evidence` e `limitations`; não escrevem no projeto.

Os controles nativos de aprovação são preservados. O MCP não aplica diffs nem
executa comandos de integração em nome do coordenador. Um resultado rejeitado
não libera dependências. Mudanças concorrentes devem ser revisadas antes de aplicar.

As consultas do painel e de estado são somente leitura. Se um processo morreu
sem conseguir atualizar o estado, `recoveryNeeded` sinaliza a situação; `resume`
reconcilia os processos e preserva tarefas interrompidas para decisão explícita.

## Plano explícito opcional

```json
{
  "objective": "Revisar e melhorar um módulo",
  "cwd": "/caminho/real/do/projeto",
  "tasks": [
    {
      "id": "proposta",
      "prompt": "Leia o módulo e proponha a correção delimitada.",
      "allowedPaths": ["src/modulo.ts"],
      "acceptance": ["Preservar o contrato público e explicar a alteração"],
      "model": "gpt-6-luna",
      "effort": "max",
      "mode": "normal"
    }
  ]
}
```

`t3-orchestrator run plano.json` cria/inicia. Não é necessário montar JSON para
o uso normal: o coordenador faz isso por MCP. `plan` e `worker` continuam sendo
prévias locais, sem inferência nem execução.

## Instalação e estado

Fonte versionada: `infra/codex-orchestrator`. Instalação independente do projeto:
`~/.local/share/t3-economic-orchestrator/releases/<versão>`. O ponteiro `current`
é ativado por rename atômico depois de dependências, sintaxe e imports válidos.
Wrappers estáveis atendem os três clientes e preservam binários oficiais.

```sh
cd infra/codex-classifier
npm run build
cd ../codex-orchestrator
node install.mjs
```

Configuração do operador fica no `config.json` global e não entra no Git.
SQLite, resultados e logs privados ficam em `~/.local/state/t3-economic-orchestrator`.
Prompts/contratos existem no banco privado para retomada; eventos públicos e
projeções do painel removem tokens de claims, identidades de processo e contexto.
Logs de workers ficam privados e limitados a 4 MiB; resultados a 256 KiB;
execuções têm prazo de dez minutos e heartbeat a cada dez segundos.

Backups da instalação registram conteúdo, modo, symlinks e ausência anterior dos
arquivos gerenciados. Falha de instalação restaura o estado anterior. Não
restitua um backup antigo sobre configurações recentes sem comparar os arquivos.

## O que foi inspirado e o que foi comprovado

O projeto adota padrões de coordenação com especialistas, estado persistente e
fluxos tipados documentados por [OpenAI Agents](https://openai.github.io/openai-agents-js/guides/multi-agent/),
[LangGraph](https://docs.langchain.com/oss/javascript/langgraph/persistence) e
[CrewAI Flows](https://docs.crewai.com/v1.15.26/en/concepts/flows).
As decisões e limites estão em [DESIGN.md](DESIGN.md).

Não há benchmark comparativo que sustente um ranking “top 1”. Build/lint e uma
execução delimitada comprovam apenas os cenários registrados no relatório local
da instalação. Fast solicitado e suportado no catálogo não equivale a confirmação
do tier faturado: quando o backend não informa esse campo, o recibo diz
`billingTierConfirmed: false`.

## Por que Sol + Luna, e quando compensa

Sol mantém a visão do trabalho, resolve ambiguidades e revisa o resultado. Luna
recebe uma parte bem definida: mapear usos, analisar um módulo, comparar opções
com dados fornecidos ou propor uma alteração com critérios claros. Até dois
workers simultâneos; várias tarefas podem rodar em ondas. Uma saudação, ajuste
trivial ou decisão indivisível não ganha um plano de agentes.

As [orientações oficiais de subagentes](https://developers.openai.com/codex/multi-agent)
recomendam Luna para trabalho delimitado e Sol para coordenação exigente. Cada
agente também consome contexto, raciocínio e ferramentas; esforço max não garante
que o custo total será menor. O coordenador deve revisar propostas e evitar
repetir integralmente o trabalho delegado.

Na [tabela Codex de créditos](https://learn.chatgpt.com/docs/pricing#token-rates),
Luna padrão custa 2,5 créditos por milhão de tokens de entrada e 12,5 de saída;
Sol 6.1 custa 50 e 250. São tarifas unitárias 20 vezes menores nessas duas
categorias; entrada em cache tem relação diferente. Isso não mede economia total
por tarefa nem converte diretamente a franquia da assinatura em tokens.
[Fast](https://learn.chatgpt.com/docs/agent-configuration/speed) consome 2,5 vezes
os limites incluídos da assinatura ou 2 vezes créditos comprados/PAYG.
Referências consultadas em 09/10/2026; tarifas podem mudar.
