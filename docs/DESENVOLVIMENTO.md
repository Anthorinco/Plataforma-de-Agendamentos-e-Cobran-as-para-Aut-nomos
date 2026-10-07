# Desenvolvimento local

## Instalação

Execute os comandos a partir da raiz do repositório. Use Node.js 24.x e o lockfile npm existente.

```sh
nvm use
cp .env.example .env
```

Preencha `.env` com credenciais de desenvolvimento. Não sobrescreva um arquivo já configurado. Confira também se existe `.env.local`: o Next.js pode carregar valores desse arquivo com precedência sobre `.env`.

```sh
npm ci
npm run dev
```

`npm ci` executa `prisma generate` pelo `postinstall`. O cliente resultante fica em `src/gerado/prisma/` e não é editado nem versionado.

## Banco de desenvolvimento

Configure `DATABASE_URL` para o runtime e `DIRECT_URL` para os comandos Prisma. Use um banco isolado de desenvolvimento; as URLs de exemplo não são um banco funcional.

Para preparar um banco de desenvolvimento com as migrações existentes:

```sh
npx prisma migrate deploy
```

Para criar uma migração após alterar `prisma/schema.prisma`, use **somente o banco de desenvolvimento**:

```sh
npx prisma migrate dev --name descricao_da_mudanca
npx prisma generate
```

Revise e versione o SQL gerado. Migrações antigas incluem restrições SQL de concorrência; não substitua o histórico por `db push`. Não use `migrate reset` em bancos compartilhados ou de produção.

## Variáveis por funcionalidade

A lista de nomes está em [`.env.example`](../.env.example). Não copie valores de produção para documentação.

| Funcionalidade | Configuração |
| --- | --- |
| URL pública | `NEXT_PUBLIC_APP_URL`. |
| Persistência | `DATABASE_URL`, `DIRECT_URL`. |
| Login Clerk | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`; webhook usa `CLERK_WEBHOOK_SECRET`. |
| Assinaturas | `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`. |
| WhatsApp | `WHATSAPP_BOT_ENABLED`, variáveis `EVOLUTION_*` e limite de instâncias. |
| E-mail | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `SUPPORT_EMAIL=agendajahubb7.com@gmail.com`. |
| Entradas públicas | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `ORIGEM_HMAC_SECRET`. |
| Notificações periódicas | `CRON_SECRET`. |
| Métricas opcionais | `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_CLARITY_PROJECT_ID`. |

Flags de simulação não comprovam entrega real. A existência de uma variável no exemplo, como as de Sentry, não comprova que o serviço esteja integrado.

## Verificações

Para uma mudança pequena, comece por `npm run lint`. Em alterações de regra, execute o teste relacionado, por exemplo:

```sh
npm test -- testes/unitarios/agenda/fluxo-reserva.test.ts
```

Integração exige Docker disponível e porta 55432 livre. `npm run test:integracao` recria bancos descartáveis e remove os volumes ao final, salvo `MANTER_POSTGRES_TESTE=true`. E2E usa localhost:3000 e pode reutilizar o servidor local; cenários autenticados podem exigir `PLAYWRIGHT_STORAGE_STATE` privado.

## Problemas comuns

- Cliente Prisma ausente: execute `npx prisma generate` após configurar o ambiente.
- Banco indisponível: confira nomes de variáveis e conectividade, sem imprimir URLs com senha em logs compartilhados.
- Login indisponível: confira as chaves Clerk e os endereços autorizados na conta de desenvolvimento.
- Integração desligada: confirme a configuração do recurso antes de tratar a ausência de credenciais como bug.
- Ambiente diferente entre terminal e aplicação: confira `.env.local` e variáveis exportadas no processo.
