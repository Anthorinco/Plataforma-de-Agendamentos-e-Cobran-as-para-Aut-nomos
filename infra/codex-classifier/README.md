# Codex Classifier

Classificador de tarefas por MCP, CLI ou hook. Recomenda **somente** `gpt-6-luna`,
`gpt-6.1-sol` ou `gpt-6-astra`, com `low`, `medium`, `high`, `xhigh` ou `max`.
O motor também usa apenas um desses modelos: por padrão, Codex com Luna/high.
Gemini, Jev e suas credenciais deixaram de ser necessários.

## Critério de seleção

Modelo e esforço são avaliados separadamente pelo trabalho solicitado, considerando
profundidade lógica, dependências, clareza, investigação, consequências de erro e
restrições. Termos técnicos, tamanho do prompt e número de arquivos não bastam.
Negação, exemplos, logs e contexto não podem se transformar em pedidos de execução.

| Trabalho solicitado | Modelo e esforço de partida |
| --- | --- |
| Saudação, comando pontual, troca de cor ou correção de texto | Luna / low |
| README a partir de informações fornecidas | Luna / medium |
| Combinação de dados sob critérios claros | Luna / high, podendo chegar a xhigh |
| Validação condicional, utilitário ou revisão de rota isolada | Sol 6.1 / high |
| Feature completa, integração ou diagnóstico sem causa conhecida | Sol 6.1 / xhigh |
| Cobrança idempotente, estornos e eventos concorrentes complexos | Sol 6.1 / max |
| Auditoria corporativa massiva ou protocolo crítico com invariantes formais | Astra / xhigh ou max |

Esses pares são a **política deste projeto**, não uma tabela de garantias da OpenAI.
O piso high do Sol e a restrição de Astra aos casos extremos preservam as diretrizes
do usuário. A OpenAI também documenta Sol/medium e Astra/low; por isso, overrides
podem solicitar esses esforços. Não há aumento automático de high para xhigh,
nem ligação automática entre max e Astra. Luna pode receber esforços altos quando
a tarefa continua focada e bem especificada.

O classificador estima uma recomendação; não existe nível universalmente exato
dedutível só pelo prompt. `confidence` é estimativa do motor, não acurácia medida;
`score` é a posição do effort na escala 1–5. Só uma avaliação com tarefas reais,
resultados revisados e custos medidos permite comparar a precisão das escolhas.

## Como funciona sem fallback genérico

1. Valida prompt, contexto e overrides.
2. Resolve localmente saudações isoladas e overrides completos, sem inferência.
3. Para outras tarefas, consulta Codex com schema JSON e política compartilhada.
4. Valida enums, confiança e justificativas em runtime; deriva score pelo effort.
5. Preserva overrides parciais e avalia o parâmetro restante pela tarefa.

Não troca de modelo por timeout, falta de acesso ou resposta inválida. Erros são
explícitos no CLI/MCP; o hook permite continuar sem alterar a configuração e avisa
que não houve seleção. Há uma única repetição no mesmo modelo para erro transitório
(429/502/503/504), dentro do timeout total. Não há extração por regex de respostas
livres nem default silencioso para Sol/xhigh.

Pedidos idênticos compartilham a mesma chamada em andamento e cache em memória de
cinco minutos, limitado a 128 entradas. O contexto faz parte da chave. Erros não
são armazenados. O cache é por processo: MCP reutiliza; invocações independentes
de CLI/hook não compartilham o cache.

O processo de inferência usa diretório temporário, sandbox de leitura, schema de
saída, instruções próprias, configuração do usuário desativada e sessão efêmera.
`CLASSIFIER_ACTIVE=1` impede recursão. Os arquivos temporários são removidos;
autenticação e estado operacional continuam sob o controle do CLI Codex.

## Uso

Pré-requisitos: Node 24, dependências do repositório instaladas, Codex CLI atual
(com `--ignore-user-config`, `--ignore-rules`, `--ephemeral` e `--output-schema`)
e `codex login` com acesso ao modelo escolhido para a inferência.

```bash
cd '/home/anthoni/Coding/AgendaJÁ/infra/codex-classifier'
npm run build
node dist/cli.js effort 'Implemente uma agenda com disponibilidade e persistência'
node dist/cli.js model '/model sol /effort high Ajuste a validação do formulário'
node dist/index.js  # servidor MCP stdio
```

`/model` e `/effort` (ou `--model` e `--effort`) devem aparecer **no início** do
prompt. Aliases aceitos: `luna`, `sol`, `astra`, além dos três slugs exatos.
Comandos citados no corpo ou no contexto não são overrides. Modelos antigos ou
inventados são rejeitados. As ferramentas em português e inglês usam a mesma
política; `choice`, `score` e `noul` continuam disponíveis pelo motor Codex.

| Variável | Padrão | Função |
| --- | --- | --- |
| `CLASSIFIER_DRIVER` | `codex` | Único driver aceito |
| `CLASSIFIER_MODEL` | `gpt-6-luna` | Modelo que avalia o pedido; só os três slugs permitidos |
| `CLASSIFIER_REASONING_EFFORT` | `high` | Esforço do avaliador, distinto do esforço recomendado |
| `CLASSIFIER_TIMEOUT_MS` | `45000` | Timeout total, entre 1000 e 120000 ms |
| `CLASSIFIER_CODEX_BIN` | `codex` | Caminho do executável |

Para priorizar a análise semântica em pedidos muito ambíguos, configure
`CLASSIFIER_MODEL=gpt-6.1-sol`; a troca é explícita, não um fallback. Cada pedido
não resolvido localmente/cache consome uso da conta no modelo avaliador.

## Configuração MCP e hook

Inicialmente, em 2026-10-01, os MCPs `decisionClassifier` e `smartRouter` desta máquina apontavam
para `/home/anthoni/.codex/tools/codex-smart-router/index.mjs`, uma implementação
separada. Editar esta pasta não atualiza essa outra cópia.
Para usar este pacote, substitua o ponto de entrada da seção existente, por exemplo:

```toml
[mcp_servers.decisionClassifier]
command = "node"
args = ["/home/anthoni/Coding/AgendaJÁ/infra/codex-classifier/dist/index.js"]

[mcp_servers.decisionClassifier.env]
CLASSIFIER_DRIVER = "codex"
CLASSIFIER_MODEL = "gpt-6-luna"
```

Use um único servidor para evitar ferramentas duplicadas e reinicie o cliente após
alterar a configuração. Não adicione novamente uma seção TOML que já existe.

A ativação local foi feita em 2026-10-01: os dois nomes foram preservados por
compatibilidade e agora apontam para `dist/index.js` deste pacote, com driver Codex
e avaliador Luna/high. Foi criado um backup protegido do `config.toml`, e uma nova
instância MCP respondeu como versão 1.1.0 pelo caminho configurado. Sessões que já
tinham o processo antigo carregado precisam ser reiniciadas para usar a nova versão.

O hook mantém `node dist/hook-handler.js` como entrada. Sincroniza apenas chaves
na raiz do `config.toml` com escrita atômica, preservando perfis e seções. Respeita
o `CODEX_HOME` já configurado. Alterar esse arquivo estabelece defaults futuros;
isso não comprova mudança do modelo de um turno já iniciado. O prefixo da resposta
indica a recomendação; confirme o modelo em execução no seletor do cliente.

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

### Verificação básica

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
