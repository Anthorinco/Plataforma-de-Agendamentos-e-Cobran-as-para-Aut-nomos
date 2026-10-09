# Codex Classifier + Orquestrador Econômico

Versão **1.5.0**, perfil Sol/Luna integrado em 2026-10-09.
O pacote possui a política compartilhada. Seu `dist/` é implantado em
`~/.local/share/t3-economic-orchestrator/current/classifier/dist/`, usado por T3, VS Code
e terminal em qualquer diretório, sem depender do checkout do AgendaJá.

## Fluxo único

```text
Prompt → proposta compartilhada → auditor Sol 6.1/low → modelo + effort + estratégia → execução
```

- `src/routing.ts`: proposta local, interpretação de controles e prévia das subtarefas.
- `src/policy.ts`: política, schema e validação do resultado do auditor.
- `src/adapter.ts`: uma auditoria semântica, cache e preservação dos controles do usuário.
- `src/drivers/codex-driver.ts`: auditor via Codex efêmero, sem ferramentas nem delegação.
- Orquestrador global: valida o catálogo da conta e aplica o resultado ao App Server.

O auditor de roteamento é fixo em **`gpt-6.1-sol` / `low`**. Ele confirma ou corrige
modelo, effort e estratégia da proposta. Seu effort não limita o effort de execução:
uma integração pode executar em Sol/xhigh e uma lógica financeira em Sol/max.
A auditoria consome uso de Sol e acrescenta latência; não há economia medida.
Comandos que apenas alteram modo não exigem uma decisão semântica.

A tabela descreve o perfil legado `economic`; em `sol-luna`, Astra exige override explícito.

| Ação solicitada | Proposta de execução |
| --- | --- |
| Saudação, pergunta direta, comando simples | Luna / low |
| Documentação, síntese, tradução | Luna / medium |
| Engenharia ou alteração visual delimitada | Sol 6.1 / high |
| Feature completa, integração, investigação | Sol 6.1 / xhigh |
| Mudança financeira, autenticação/sessão, concorrência crítica | Sol 6.1 / max |
| Complexidade excepcional demonstrada | Astra / max |

`strategy=direct` mantém a tarefa no coordenador. `bounded-delegation` permite
subtarefas úteis delimitadas, com limite de dois auxiliares gerenciados. No perfil
`sol-luna`, Sol coordena engenharia e Luna/max/normal produz
propostas pelo MCP `economicOrchestrator`. O coordenador integra e aceita com
evidência antes de liberar dependências. No perfil `economic`, a política anterior
continua disponível. Respostas simples continuam diretas em Luna. O auditor permanece Sol/low nos dois perfis.

`src/profiles.ts` lê o perfil do arquivo confiável apontado por
`CLASSIFIER_ORCHESTRATION_CONFIG`. O modelo obrigatório do perfil entra no contrato
do auditor antes da inferência. Overrides iniciais do usuário têm prioridade.
Coordenador e workers usam normal por padrão. Worker fast exige mode=fast, sessionId real e MODO FAST registrado nessa conversa. O perfil legado astra-sol-fast migra para sol-luna. [Orquestrador 2](../codex-orchestrator/README.md).

## Controles e isolamento

Overrides `/model` e `/effort` (também `--model`/`--effort`) só valem no início do
prompt. Aliases: `luna`, `sol`, `astra` e os slugs exatos. Overrides têm prioridade,
inclusive efforts abaixo do piso automático Sol/high.

`MODO FAST` é opt-in explícito e persiste na conversa até `MODO NORMAL`. Citações,
exemplos, urgência e decisões do auditor não ativam fast. Passe o ID real da conversa
em `sessionId` / `--session`; sem ID, o modo começa em normal. O T3 passa seu thread ID. Modo recebido do cliente, previous.mode e campos mode de propostas não autorizam fast. Estados legados sem origem user-mode-command são tratados como normal.

O hook nunca escreve em `config.toml`. Fora do T3, fornece uma recomendação auditada;
em processos com `T3_ECONOMIC_ROUTING_ACTIVE=1`, deixa o roteamento para o App Server,
evita outra classificação e retorna imediatamente. Turnos ativos conservam o par
com que começaram. Não há fallback de modelo se auditor ou catálogo falharem.

Pedidos idênticos compartilham cache por processo de cinco minutos, até 128 entradas.
Prompt, contexto, estado anterior, sessão e modo fazem parte da chave. Falhas não são
armazenadas. Uma falha transitória pode repetir no mesmo auditor, dentro do timeout total.
No T3, interrupções cancelam a auditoria pendente; mensagens de protocolo continuam fluindo.

## Uso

```sh
npm run build
node dist/cli.js route 'Implemente uma integração de agendamento'
node dist/cli.js model '/model sol /effort high Ajuste a validação'
node dist/cli.js model 'MODO FAST: Documente os comandos' --session <id-real>
node dist/index.js
```

A saída inclui `model`, `effort`, `mode`, `strategy`, `orchestration`, `audit`,
`confidence`, `rationale` e `suggested_approach`. `confidence` é estimativa do auditor;
`score` é a posição do effort na escala 1–5. Nenhum deles mede acurácia.

| Variável | Padrão | Função |
| --- | --- | --- |
| `CLASSIFIER_DRIVER` | `codex` | Driver das ferramentas primitivas |
| `CLASSIFIER_MODEL` | `gpt-6.1-sol` | Modelo de `choice`, `score` e `noul`; não troca o auditor de roteamento |
| `CLASSIFIER_REASONING_EFFORT` | `low` | Effort das ferramentas primitivas |
| `CLASSIFIER_TIMEOUT_MS` | `45000` | Timeout total, entre 1000 e 120000 ms |
| `CLASSIFIER_CODEX_BIN` | `codex` | Executável real, não o wrapper do T3 |

Depois de mudar `src/` e executar build, implante o runtime com
`node ../codex-orchestrator/install.mjs`.

A configuração local mantém **`decisionClassifier`** como MCP ativo e desativa o alias
duplicado **`smartRouter`**. Novos processos carregam a versão 1.5.0; clientes abertos
precisam ser reiniciados para recarregar MCPs e o wrapper. O AppImage com Limits é independente.

## Verificação básica

```sh
npm run build
npm run lint
npm run smoke
node /home/anthoni/.local/share/t3-economic-orchestrator/smoke.mjs
```

Os smokes usam transporte simulado, verificam auditor fixo, controles, cache, isolamento,
cancelamento e preservação do protocolo. `dist/` é versionado e deve acompanhar `src/`.
A documentação do contrato é o [App Server da OpenAI](https://learn.chatgpt.com/docs/app-server).

## Evidência da integração em 2026-10-07

Build, lint e os dois smokes básicos passaram. Uma auditoria real de ajuste visual
retornou Sol/high. Em um turno mínimo pelo App Server real, o auditor Sol 6.1/low
corrigiu a proposta para Luna/low; a execução concluiu e o registro `turn_context`
do próprio Codex confirmou Luna/low. O relatório sem prompts está em
`~/.local/state/t3-economic-orchestrator/unification-validation.json`.
Essa verificação usa uma conversa isolada; a UI já aberta do T3 precisa recarregar
seus processos. A qualidade das escolhas em tarefas arbitrárias não foi medida.

## Fontes consultadas em 2026-10-01

### Documentação oficial — base técnica

- [Modelos no Codex](https://developers.openai.com/codex/models): Sol 6.1 para
  programação complexa, Luna para trabalho focado e Astra para as tarefas mais
  difíceis. Aumentar effort pode melhorar o resultado, mas custa tempo e tokens;
  esforços não são equivalentes entre gerações. Max é para os problemas mais difíceis.
- [Seleção de modelos](https://developers.openai.com/api/docs/guides/model-selection):
  avaliar modelo e esforço conforme qualidade, latência e custo; comparar com as
  mesmas entradas e manter a configuração mais leve que atende à qualidade desejada.
- [Família GPT-6](https://developers.openai.com/api/docs/guides/latest-model):
  diferencia os três perfis e documenta low/medium/high/xhigh/max para Sol 6.1.
  Disponibilidade e controles dependem da conta e do cliente.

### Reddit e X — observações, sem valor de benchmark generalizável

- [r/codex: uso de Sol, Luna e escalada para Astra](https://www.reddit.com/r/codex/comments/1wtvwvl/are_you_guys_seeing_this/):
  relato favorável ao Sol e ao uso de modelos diferentes por papel. Não demonstra
  equivalência universal com Astra nem mede a precisão deste classificador.
- [r/PiCodingAgent: comparação em dez tarefas próprias](https://www.reddit.com/r/PiCodingAgent/comments/1wu6q7l/gpt56_sol_gpt6_sol_gpt61_sol_in_pi_and_codex/):
  relata variação por harness; o conjunto pequeno não distingue todos os limites
  dos modelos. Reforça comparar no mesmo fluxo real.
- [r/OpenaiCodex: relato desfavorável em trabalho visual](https://www.reddit.com/r/OpenaiCodex/comments/1wtrad9/gpt_61_sol_has_been_pretty_disappointing_that_i/):
  expectativas e resultados divergentes. Serve como contraponto aos elogios,
  não como evidência de que sempre é necessário Astra para UI.
- [X: @ibragim_bad](https://x.com/ibragim_bad/status/2105304181460373933):
  thread referenciada pelo próprio autor no relato do Reddit acima. A leitura
  direta retornou HTTP 403; o conteúdo da thread não foi usado como evidência.
- [X: @ajaypv4, comparação de animação JavaScript](https://x.com/ajaypv4/status/2102791440422310102),
  acessível na consulta pelo [espelho público do perfil](https://w.twstalker.com/ajaypv4):
  o autor relata vantagens e limitações visuais do Astra em uma comparação pontual.
  Fonte indireta, sem controle independente; nenhuma regra de roteamento depende dela.
- [Artigo de @0xCodila no X, via espelho](https://threadnavigator.com/thread/2105037810591772840/):
  sugere comparar Sol e Astra na mesma tarefa exigente antes de adotar um padrão.
  Conteúdo secundário; especificações foram verificadas na documentação oficial.

### Verificação histórica de 2026-10-01

```bash
npm run build
npm run lint
npm run smoke
```

O smoke usa um executável simulado para verificar contratos, overrides, cache,
chamadas concorrentes e ausência de troca de modelo em falhas. Não é uma avaliação
de acurácia nem comprova acesso ao serviço real. `dist/` é versionado e precisa
acompanhar as alterações em `src/`.

Nesta alteração também houve uma classificação real com Luna/high: o pedido de
cobrança idempotente com webhooks duplicados, eventos fora de ordem e estornos
concorrentes retornou Sol 6.1/max, sem fallback. Esse caso confirma o transporte
e uma decisão coerente com a política; não mede a acurácia geral. A primeira
tentativa ficou bloqueada pela escrita de estado de Codex no sandbox; a execução
com permissão para esse estado concluiu normalmente.
