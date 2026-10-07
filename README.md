# AgendaJá

Aplicação de agendamentos para profissionais autônomos, com perfil público, serviços, agenda, clientes, assinaturas e integração WhatsApp. Monólito em Next.js, React e TypeScript, com PostgreSQL/Prisma, Clerk e Mercado Pago.

## Comece aqui

1. Leia [Desenvolvimento local](docs/DESENVOLVIMENTO.md) para instalar e configurar o ambiente.
2. Consulte [Arquitetura](docs/ARQUITETURA.md) para localizar a funcionalidade que vai alterar.
3. Siga [Manutenção e contribuição](CONTRIBUTING.md) para fazer mudanças consistentes.
4. Para publicar ou investigar integrações, consulte [Operação](docs/OPERACAO.md).

Requisitos: Node.js **24.x** (ver `.nvmrc`) e npm. Docker é necessário apenas para os testes de integração PostgreSQL.

```sh
nvm use
cp .env.example .env
# Preencha as variáveis do seu ambiente de desenvolvimento antes de continuar.
npm ci
npm run dev
```

Abra `http://localhost:3000`. O `postinstall` gera o cliente Prisma. Configurar o ambiente não cria nem migra automaticamente o banco: siga o guia de desenvolvimento. Login e operações persistidas exigem as integrações correspondentes.

## Estrutura

| Pasta | Responsabilidade |
| --- | --- |
| `src/app/` | Rotas, layouts, páginas e endpoints Next.js. |
| `src/modulos/` | Funcionalidades e regras por domínio. |
| `src/componentes/` | Interface compartilhada, agrupada em `publico/`, `tema/`, `metricas/`, `landing/`, `painel/` e `ui/`. |
| `src/compartilhado/` | Autenticação, banco, contratos e adaptadores comuns. |
| `prisma/` | Schema e histórico de migrações. |
| `public/` | Assets efetivamente usados pela aplicação. |
| `testes/` | [Testes unitários por área, integração e navegador](testes/README.md). |
| `scripts/` | Ferramentas agrupadas em `qualidade/`, `benchmarks/` e `operacao/`. |
| `infra/` | Serviços operacionais e ferramenta auxiliar de agentes. |
| `docs/` | Guias atuais e planos históricos separados. |

## Comandos usuais

| Comando | Uso |
| --- | --- |
| `npm run dev` | Desenvolvimento local. |
| `npm run lint` | Verificação básica de qualidade. |
| `npm run typecheck` | Tipos TypeScript, quando necessário. |
| `npm test -- testes/unitarios/compartilhado/telefone.test.ts` | Exemplo de teste dirigido a um arquivo. |
| `npm run test:integracao` | Bancos descartáveis PostgreSQL em Docker. |
| `npm run test:e2e` | Testes no navegador com Playwright. |
| `npm run prisma:validate` | Validação do schema. |
| `npm run secrets:scan` | Busca de padrões conhecidos de segredos. |
| `npm run build` / `npm start` | Build e servidor de produção local. |
| `npm run check` | Lint, tipos, schema, testes unitários e build; verificação ampla. |

Use verificações proporcionais à mudança. O índice completo está em [docs/README.md](docs/README.md). Planos antigos não são comprovação de funcionamento em produção.
