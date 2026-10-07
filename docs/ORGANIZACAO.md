# Organização do projeto

A estrutura segue as responsabilidades do monólito Next.js. Componentes e testes são agrupados por função; regras de negócio ficam no domínio existente.

```text
src/
  app/                   rotas, layouts, páginas, endpoints e metadados
  modulos/               agenda, assinaturas, avaliações, clientes,
                         integrações, notificações, perfis e serviços
  componentes/
    publico/             composição e estados das páginas públicas
    tema/                provedor e botão de tema
    metricas/            consentimento e preferências
    landing/             composição da home
    painel/              elementos compartilhados do painel
    ui/                  biblioteca visual base
  compartilhado/         contratos, infraestrutura e utilitários comuns
  gerado/prisma/         cliente regenerado pelo Prisma
prisma/                  schema e migrações aplicadas
public/                  assets servidos por URL
testes/                  unitários por área, integração, E2E e suporte
scripts/
  qualidade/             scanner e runner de integração
  benchmarks/            medições locais
  operacao/              recuperação operacional
infra/                   serviços systemd e classificador auxiliar
docs/                    guias atuais e especificações
  historico/             relatos e planos datados
```

`marca.tsx` e `estado-conteudo.tsx` atendem a várias áreas e ficam na raiz de `src/componentes/`. Componentes exclusivos pertencem a `src/modulos/<dominio>/componentes/`. Arquivos específicos de uma rota podem ficar junto dela, conforme as convenções do App Router.

As configurações descobertas pelas ferramentas permanecem na raiz: Next.js, TypeScript, ESLint, Prisma, Vitest e Playwright. `docker-compose.test.yml` é consumido pelo runner de integração. Os ambientes privados continuam nos locais esperados pelo Next.js e pelas ferramentas operacionais.

## Revisão de 06/10/2026

- Componentes públicos, de tema e de métricas foram agrupados por responsabilidade, com seus imports atualizados.
- Os 46 arquivos unitários existentes foram distribuídos por área. Imports relativos da aplicação passaram a usar `@/`; a seleção recursiva do Vitest continua incluindo todos.
- Os scripts de verificação passaram para `scripts/qualidade/`, com atualização dos comandos npm e do índice.
- O relato anterior passou para [histórico de 27/09/2026](historico/ORGANIZACAO-2026-09-27.md), preservando o contexto daquela limpeza.
- Sem servidor Next.js ativo, foram removidos `.next/cache/`, `.next/dev/` e `tsconfig.tsbuildinfo`: aproximadamente 871 MiB de arquivos regeneráveis. O build de produção e os tipos em `.next/types/` foram preservados.

Validação local: lint e TypeScript sem erros; conferência de imports, caminhos e links locais. Os 46 arquivos unitários foram preservados, e as alterações anteriores ao trabalho permaneceram intactas. Não foram executados suíte de testes, build ou deploy nesta revisão.

Consulte [Arquitetura](ARQUITETURA.md), [Testes](../testes/README.md) e [Scripts](../scripts/README.md) para localizar os consumidores de cada área.

## Limpeza de gerados

Com o servidor Next.js encerrado, caches locais de `.next/cache/`, artefatos de desenvolvimento em `.next/dev/` e `*.tsbuildinfo` podem ser regenerados. Resultados de navegador em `playwright-report/` e `test-results/` também são descartáveis quando não servem como evidência de uma investigação em andamento.

O cliente em `src/gerado/prisma/` e as dependências são usados pelo ambiente local. O build de produção e `.next/types/` são preservados nesta revisão. `infra/codex-classifier/dist/` contém entradas executáveis declaradas e consumidores externos; mantenha fonte e saída compilada coerentes.

## Ao acrescentar ou mover arquivos

1. Use a pasta da responsabilidade existente; crie uma subpasta apenas quando houver arquivos relacionados para agrupar.
2. Confira imports, mocks, comandos npm, configurações e links antes de mover. Prefira `@/` nos imports da aplicação.
3. Mantenha migrações, snapshots, ícones de rota e URLs públicas nos caminhos de seus consumidores.
4. Preserve alterações pendentes e arquivos privados. Não use limpeza global do Git para organizar o projeto.
5. Rode lint e confira os caminhos alterados. Use uma verificação adicional somente quando a mudança exigir.
