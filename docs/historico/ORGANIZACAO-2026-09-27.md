> Relato histórico de 27/09/2026, arquivado em 06/10/2026. Os caminhos mencionados representam a organização daquela data. Consulte a [organização atual](../ORGANIZACAO.md).

# Organização e limpeza — 27/09/2026

## Estrutura adotada

O código já possui separação por domínio em `src/modulos/`. Essa estrutura foi mantida, assim como os caminhos convencionais do Next.js, as configurações na raiz, os contratos, os testes e as migrações.

Os quatro documentos de `Planejamento/` passaram para `docs/historico/` e receberam aviso de contexto histórico. A pasta antiga foi retirada. Os guias de desenvolvimento, arquitetura, operação e contribuição passam a ser a entrada de manutenção.

Ferramentas específicas foram agrupadas em `scripts/benchmarks/` e `scripts/operacao/`. Os imports relativos do benchmark e a resolução da raiz no script de recuperação foram ajustados para os novos caminhos. Os scripts chamados pelo `package.json` permaneceram nos caminhos existentes.

## Itens removidos

| Itens | Evidência e motivo |
| --- | --- |
| `scripts/estresse-vps-whatsapp.mjs`, `teste-limite-vps.mjs`, `teste-usecase-agendaja.mjs` | Ferramentas pontuais de carga com alvo fixo, túneis temporários e credencial literal; sem consumidores no restante do checkout. |
| `scripts/bench_stress.py` | Consumido apenas pelo script de carga removido. |
| `public/hero-showcase-{dark,light}-v2.webp` | Sem referências no código, testes ou configurações inspecionadas. |
| `public/prints/{agenda,dashboard,pagamento,plano,servicos}-{claro,escuro}-v2.webp` | Prints antigos sem referências; a home utiliza os dois dashboards v3 preservados. |
| `playwright-report/`, `test-results/`, `tsconfig.tsbuildinfo` | Resultados/cache locais regeneráveis e já ignorados pelo Git. |

Os assets removidos não eram arquivos de rota por convenção. Ícones do App Router, favicon, logotipos, imagens de ofícios, ícones PWA e snapshots de teste foram preservados. URLs diretas dos assets antigos deixarão de existir após uma futura publicação; consumidores externos não são detectáveis apenas pelo checkout.

## Itens preservados

Dependências, build local `.next/`, arquivos privados de ambiente, chaves, backups e estado Clerk foram preservados. Não foram apagados modelos ou migrações com nomes legados, pois podem guardar dados e regras necessários. O classificador auxiliar também mantém seu caminho e entradas compiladas.

Nenhuma credencial foi rotacionada, migração aplicada ou publicação realizada nesta organização. A chave literal encontrada nos scripts removidos requer rotação pelo responsável, inclusive porque pode permanecer no histórico Git.

## Como manter

Use `docs/` para guias vivos e `docs/historico/` para relatos datados. Mantenha o índice e os links ao mover documentos. Agrupe ferramentas por finalidade, atualize seus consumidores e confira a resolução de caminhos. Remova arquivos somente após verificar referências e efeitos, evitando apagar código gerado necessário ou histórico de banco.
