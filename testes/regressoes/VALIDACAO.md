# Validação das regressões — 24/10/2026

`npm run test:regressoes` terminou com código 0: **237 testes aprovados**, sem falhas ou testes ignorados na seleção.

| Camada | Resultado | Escopo |
|---|---|---|
| Vitest | 221 testes, 24 arquivos | Código real com fronteiras de banco, autenticação e integrações simuladas |
| Node test runner | 4 testes | Scanner, lock histórico, restauração com SSH/SCP falsos, classificador com CLI falsa em caminho acentuado |
| Playwright / Chromium | 12 testes | Componentes React reais, formulário/erro público/consentimento, sem Next ou provedores reais |

O inventário contém **28 grupos de bugs e 7 invariantes**, provenientes do ai-memory (`default/agendaja`), registros Codex e documentos legíveis do Antigravity. A [matriz](README.md) mostra fonte e testes para cada grupo, reaproveitando testes já existentes.

Evidências regeneráveis: `test-results/regressoes-unitarios.json` e `test-results/regressoes-browser.json`. O diretório é ignorado pelo Git. O comando encerra com erro se faltar arquivo mapeado ou se uma etapa falhar.

## Prova de que o teste detecta a regressão

No formulário real, a troca temporária de `onSubmit` por `action={criarReserva}` reproduziu a perda de dados do React 19.3. O novo teste falhou em `getByLabel('Seu nome completo').toHaveValue('Ana Silva')`, recebendo `""`. O arquivo foi restaurado byte a byte em `finally`, e a execução completa posterior passou. O log dessa prova está em `test-results/prova-regressao-formulario.txt`.

Os casos de `P2010`/`23P01`, `40P01` e `40001` percorrem o POST real do webhook, o bot real e o ciclo real; o banco simulado lança o erro. Os três retornam HTTP 200 e mensagem recuperável, evitando resposta `repetir_depois` nesse cenário.

## Conferências adicionais

- `npm run lint`: código 0, zero erros e três avisos preexistentes de imports não usados em `infra/codex-orchestrator/orchestrator.mjs`.
- `git diff --check`: aprovado.
- Workflow `.github/workflows/regressoes.yml`: YAML válido; configura Node 24, Chromium e execução de lint/regressões em push e pull request, com artefatos. Não foi executado no GitHub durante esta validação local.
- `npm run typecheck`: continua falhando no conflito preexistente entre `.next/dev/types/routes` e `.next/types/routes` (`LayoutRoutes`, rota `/cadastro`).
- Conferência dos tipos com configuração temporária externa, sem incremental e excluindo apenas `.next/dev` além de `node_modules`: aprovada, incluindo os novos testes. O `tsconfig.json` do projeto não foi alterado.
- Chromium exigido pelo Playwright 1.64 foi instalado no cache local. Não houve mudança de dependências nem do lockfile.

Duas expectativas antigas da suíte foram atualizadas para o código atual: os sete destinos da navegação, incluindo Equipe, e o catálogo de serviços na demonstração da página inicial. Nenhum comportamento de produto foi alterado para acomodar esses testes.

Na etapa de validação não foram feitos build, stress test, migração, acesso a banco/VPS/provedor real, commit, push ou deploy. As alterações de correção já presentes no início do trabalho foram preservadas. Limites de produção e casos externos sem diagnóstico constam da matriz; estes testes não garantem ausência de novos bugs.
