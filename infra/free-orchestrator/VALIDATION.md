# Validação local — 11/10/2026

Instalação: T3 Code 0.0.45, cliente Codex nativo 0.162.1, Node 24.20.0 e
Python 3.14.7. FCC e Prompt Master estão pinados aos commits registrados no README.

## Evidência de execução

- A instância `fcc` foi registrada nas settings do T3 com wrapper/home próprios e
  quatro modelos. As instâncias existentes e a seleção principal econômica foram
  preservadas; a seleção global de textos auxiliares passou para FCC/Nemotron.
- `model/list` pelo wrapper retornou somente Kimi K3, Nemotron 3 Super e os dois
  Qwen/OVH. `account/read` retornou `requiresOpenaiAuth: false`.
- O gateway rejeitou um pedido com `model: gpt-6.1-sol` com HTTP 400 antes de
  encaminhar inferência. Os MCPs GPT e a autenticação OpenAI são excluídos do fluxo.
- Uma execução real de `turn/start` passou pelo auditor Nemotron/NVIDIA e respondeu
  `FCC OK` com Kimi/NVIDIA. Uma tentativa anterior terminou sem texto útil; o
  provedor pode devolver saída vazia, além de falhas de quota ou transporte.
  Kimi repetiu esse comportamento numa tentativa de auditoria; por isso Nemotron
  passou a ser o padrão operacional e a geração vazia no SSE é marcada como falha.
- O worker Nemotron devolveu `FCC WORKER OK` no schema esperado, sem patches,
  usando o cliente nativo e sandbox read-only. O contrato foi revisado e aceito
  no job `892e3dfb-63c2-4cfa-9846-1c6ca83cdabc`.
- O auditor Nemotron preparou um brief real de revisão de texto, preservando
  `/model nemotron /effort low`, a língua, os fatos e o formato solicitado.
  Briefs contendo apenas pontuação agora são rejeitados.
- Os dois modelos OVH responderam a uma solicitação sintética de function calling
  sem login ou cabeçalho de autorização, antes da configuração da NVIDIA.

As primeiras tentativas dos workers identificaram transportes MCP inválidos
durante o preflight, antes da leitura do projeto. A correção fornece o stub do
orquestrador desabilitado e encerra a busca de configuração no home do usuário,
evitando importar nomes dos MCPs do Codex global para o FCC isolado. O job com
essas falhas permanece registrado, sem resultados aceitos ou retomada automática.

## Verificações básicas

TypeScript do classificador, ESLint dos arquivos alterados, sintaxe Node/Python,
`git diff --check`, limites do brief e preservação da família do provedor foram
verificados. O installer econômico executou seu doctor de catálogo sem inferência.
Não foram executados build/rebuild do T3 ou suíte completa do AgendaJá.

A conferência do registro T3 foi feita pelas settings, pelo mecanismo de watcher
da versão instalada e pelo protocolo do wrapper. A navegação visual do cliente
web exige pareamento local e não foi usada como evidência de funcionamento.

## Auditoria do AgendaJá

A revisão solicitada é executada por FCC/NVIDIA e usa a metodologia Longinus,
com relatório em `.longinus/reports/longinus_20261011_fcc.md`. Os recibos das
sessões ficam no home/estado privado FCC; o documento identifica a execução e
as lacunas. A leitura do código não comprova configurações efetivas de produção.

Os comandos de SCA coletados para a revisão foram `npm audit --json` e
`npm audit --omit=dev --json`: cinco entradas High na cadeia de dependências do
lint no primeiro, zero alertas conhecidos nas dependências de produção no segundo.
São sinais do scanner; alcance e impacto precisam da análise de código.
O scanner de segredos do projeto não encontrou correspondências conhecidas em
arquivos versionáveis. Isso não equivale a uma varredura completa do histórico Git.
