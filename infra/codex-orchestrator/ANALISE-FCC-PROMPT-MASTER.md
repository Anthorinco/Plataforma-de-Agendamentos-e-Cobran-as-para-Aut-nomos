# Free Claude Code e Prompt Master no orquestrador

Análise de 11/10/2026. Escopo: avaliar adoção; sem instalar os projetos, mudar o runtime ou executar benchmarks.

## Decisão proposta

| Candidato | Parecer | Aplicação que faz sentido |
| --- | --- | --- |
| Free Claude Code | Viável para um piloto como gateway de workers alternativos; manter Luna como padrão até medir o resultado | Codex nativo usando FCC e um modelo/provedor identificado, em tarefas delimitadas revisadas por Sol |
| Prompt Master | Aproveitar heurísticas selecionadas; evitar a skill integral como transformação automática de toda mensagem | Brief opcional para execução, preservando o original e os controles; primeiro avaliar o uso da chamada existente do auditor |

Os dois repositórios foram confirmados pelo usuário. As cópias consultadas foram fixadas nos commits:

- [Free Claude Code: 08185c78d2c8fabd87e489bbc471ca296d55e7c2](https://github.com/Alishahryar1/free-claude-code/tree/08185c78d2c8fabd87e489bbc471ca296d55e7c2), commit de 10/10/2026.
- [Prompt Master: 2bd92518e26bf659e21e3d9ab90573fcf3ddeccb](https://github.com/nidhinjs/prompt-master/tree/2bd92518e26bf659e21e3d9ab90573fcf3ddeccb), commit de 24/08/2026.

## Situação atual verificada

A instalação ativa é `2.1.0-20261009T141910161Z`, perfil `sol-luna`. Os arquivos locais `worker-runtime.mjs`, `execution-policy.mjs` e `proxy.mjs` são iguais aos da instalação ativa.

O fluxo interpreta os controles no pedido original, produz a proposta local e chama uma única auditoria Sol/low. Esse auditor seleciona parâmetros; o Sol coordenador revisa as propostas com o esforço definido para a tarefa. O proxy conserva a entrada do usuário para execução. Os workers aceitos atualmente são Luna e Sol; a configuração padrão é Luna/max/normal. Há no máximo dois workers gerenciados.

O worker exige um binário Codex nativo, consulta o catálogo pelo App Server e executa `exec --json`, sandbox `read-only`, `--ephemeral` e `--output-schema`. MCPs e delegação recursiva ficam desativados. Modelo, esforço e tier solicitados são separados dos metadados confirmados. Falhas de quota/modelo não autorizam troca automática.

Referências locais: [worker-runtime.mjs](worker-runtime.mjs), [execution-policy.mjs](execution-policy.mjs), [mcp.mjs](mcp.mjs), [proxy.mjs](proxy.mjs) e [adapter.ts](../codex-classifier/src/adapter.ts).

## Free Claude Code

FCC fornece uma camada de acesso a provedores e modelos, com suporte ao Codex. A implementação configura um provider `fcc`, usa `wire_api=responses`, prepara um catálogo e lança o binário nativo. O endpoint Responses trabalha com streaming. Isso torna plausível preservar o harness atual. Evidência: [configuração Codex](https://github.com/Alishahryar1/free-claude-code/blob/08185c78d2c8fabd87e489bbc471ca296d55e7c2/src/free_claude_code/harnesses/codex.py) e [handler Responses](https://github.com/Alishahryar1/free-claude-code/blob/08185c78d2c8fabd87e489bbc471ca296d55e7c2/src/free_claude_code/api/handlers/responses.py).

Minha preferência arquitetural é integrar **Codex nativo → FCC → modelo escolhido**, mantendo auditor e coordenador no fluxo atual. Usar Claude Code como novo harness também seria uma possibilidade, mas acrescentaria adaptação de eventos, resultado estruturado, isolamento, cancelamento e recibos. Não há benefício demonstrado que justifique essa troca nesta análise.

As adaptações necessárias seriam:

1. Representar provedor e modelo do worker de forma explícita na política e no contrato MCP. Os enums atuais impedem selecionar modelos externos.
2. Preparar configuração e catálogo específicos do worker antes da consulta pelo App Server; aplicar os mesmos dados ao `exec`. O catálogo da conta OpenAI não comprova disponibilidade em outro provedor.
3. Conservar o binário nativo como `realCodex`. O launcher `fcc-codex` não atende diretamente à verificação de formato do executável feita hoje.
4. Ampliar recibos para registrar rota solicitada e rota efetiva, sem depender apenas do alias recebido pelo cliente.
5. Preservar timeout, cancelamento, read-only, limites de resultado e aceite pelo coordenador.

O fallback do FCC é configurável: `MODEL_FALLBACKS` tem padrão `None`. Para este orquestrador, manter a lista vazia. O executor pode apresentar ao cliente o nome originalmente solicitado mesmo quando outra rota efetiva foi usada; por isso os registros do gateway devem integrar a evidência. Fontes: [settings.py](https://github.com/Alishahryar1/free-claude-code/blob/08185c78d2c8fabd87e489bbc471ca296d55e7c2/src/free_claude_code/config/settings.py) e [execution.py](https://github.com/Alishahryar1/free-claude-code/blob/08185c78d2c8fabd87e489bbc471ca296d55e7c2/src/free_claude_code/application/execution.py).

O esforço também precisa de tradução explícita. Alguns perfis convertem `max` em `high` ou `xhigh`; outros usam budgets numéricos. O catálogo gerado não anuncia tiers de velocidade. Portanto, `max` e `fast` não podem ser tratados como capacidades equivalentes às de Luna. Fontes: [profiles.py](https://github.com/Alishahryar1/free-claude-code/blob/08185c78d2c8fabd87e489bbc471ca296d55e7c2/src/free_claude_code/providers/openai_chat/profiles.py), [reasoning.py](https://github.com/Alishahryar1/free-claude-code/blob/08185c78d2c8fabd87e489bbc471ca296d55e7c2/src/free_claude_code/core/reasoning.py) e [catálogo Codex](https://github.com/Alishahryar1/free-claude-code/blob/08185c78d2c8fabd87e489bbc471ca296d55e7c2/src/free_claude_code/harnesses/codex_model_catalog.py).

A compatibilidade precisa incluir chamadas de ferramentas, continuidade, conclusão do streaming e erros úteis. A simples existência do endpoint ou de uma resposta textual não comprova o conjunto. Isso acompanha os [requisitos oficiais para gateways Codex](https://learn.chatgpt.com/docs/enterprise/gateway-compatibility).

O custo pode cair se o modelo escolhido tiver franquia adequada e entregar propostas aproveitáveis. A decisão deve considerar revisão pelo Sol, retrabalho, falhas e tempo total. As franquias dependem dos provedores; a divulgação de tokens agregados não representa uma quota garantida para uma única conta/modelo. Não foi demonstrada equivalência de qualidade com Luna.

A licença atual é [AGPL-3.0-only](https://github.com/Alishahryar1/free-claude-code/blob/08185c78d2c8fabd87e489bbc471ca296d55e7c2/LICENSE). O README do snapshot concorda com ela; a menção a MIT encontrada na pesquisa vinha de conteúdo indexado anterior. A escolha entre usar o serviço, modificar ou incorporar código precisa considerar essa licença; separar processos não constitui, por si só, uma conclusão sobre obrigações de licenciamento.

## Prompt Master

O projeto é uma skill textual para autoria explícita de prompts, com saída copiável. Tem heurísticas úteis de objetivo, restrições, contexto e evidência, mas também orienta dividir tarefas, derivar critérios, adicionar memória e limites de palavras. Sua rota Codex ainda referencia GPT-5.6, embora contenha uma regra de verificar a recência dos modelos. Fonte: [SKILL.md](https://github.com/nidhinjs/prompt-master/blob/2bd92518e26bf659e21e3d9ab90573fcf3ddeccb/SKILL.md). A licença é [MIT](https://github.com/nidhinjs/prompt-master/blob/2bd92518e26bf659e21e3d9ab90573fcf3ddeccb/LICENSE).

Esses comportamentos não formam um contrato adequado para transformar toda mensagem automaticamente. Por exemplo, um pedido com duas tarefas pode exigir coordenação conjunta; separá-lo em dois prompts pode perder essa relação. Um requisito inventado de formato ou uma memória sem proveniência também muda o trabalho recebido pelo executor.

Para seu objetivo de o auditor devolver seleção **e** um prompt melhor, compararia estas opções:

| Opção | Custo e latência | Parecer |
| --- | --- | --- |
| Reescritor separado antes do auditor | Acrescenta inferência, tokens e uma falha possível por envio elegível | Adiar até existir benefício medido |
| Auditor existente devolve um brief opcional | Evita outra ida à inferência, mas aumenta trabalho e saída do auditor | Melhor candidato inicial para um piloto pequeno |
| Coordenador prepara briefs apenas para workers | Aproveita a coordenação já existente | Primeira oportunidade para melhorar delegações sem mudar o texto de entrada |

Mesmo na opção da chamada existente, não há economia garantida: entradas e saídas maiores custam tokens, e o auditor passa a cumprir duas funções. A autoverificação da reescrita pelo mesmo modelo não equivale a uma revisão independente.

O contrato conceitual recomendado é:

```mermaid
flowchart TD
    P[Pedido original imutável] --> C[Extrair controles do original]
    C --> A[Auditor Sol/low: classificar original]
    A --> B[Brief opcional e separado]
    A --> R[Modelo, esforço e estratégia]
    B --> E[Coordenador recebe original e brief]
    R --> E
    E --> W[Workers delimitados]
    W --> V[Revisão e aceite por Sol]
```

O modo continua derivado dos comandos explícitos no original e da sessão real. O brief não pode autorizar fast, trocar `/model` ou `/effort`, apagar negações, inventar arquivos/contexto, suprimir tarefas nem ampliar permissões. O original permanece a fonte de verdade. Se a reescrita falhar, o fluxo conserva o original; isso não altera a política de falha explícita na seleção de modelos.

Eu começaria com quatro campos conceituais: objetivo, contexto comprovado, restrições existentes e critério de conclusão já pedido. Informação ausente continua ausente ou é marcada como dúvida. Comandos puros de modo, mensagens claras e instruções enviadas durante um turno ativo dispensam reescrita.

## Verificação mínima para decidir adoção

Um piloto futuro pequeno pode usar três tarefas reais: inventário de usos, proposta de correção delimitada e análise de um módulo. Comparar com Luna no mesmo escopo, exigindo proposta válida, resultado aproveitável pelo Sol e custo/tempo total observado. Para FCC, incluir uma falha de quota e confirmar que nenhuma rota alternativa foi acionada.

Para a reescrita, comparar alguns pedidos ambíguos e claros, incluindo `/model`, `/effort`, `MODO FAST`, `MODO NORMAL`, negação de escrita de código e duas tarefas relacionadas. O ganho esperado precisa aparecer em menos esclarecimentos ou retrabalho, preservando integralmente os controles. Um piloto pequeno indica viabilidade; não comprova superioridade geral.

Foi feita leitura de documentação e código, com um worker dedicado a cada avaliação e revisão pelo coordenador. As primeiras propostas foram devolvidas porque os workers não tinham acesso remoto; as avaliações foram retomadas com snapshots locais. Não foram instalados pacotes, usados provedores FCC, medidos custos/quotas reais ou alterados arquivos executáveis do orquestrador. Os recibos distinguem parâmetros solicitados de metadados efetivamente confirmados.
