# Contas e chaves externas do agendaJá

Este guia lista somente as integrações do primeiro piloto. Nunca copie um segredo real para documentação, conversa, commit ou ferramenta externa. Use `.env` no computador e o painel de variáveis da Vercel em produção.

## Integrações do piloto

| Serviço | Uso | Variáveis principais |
| --- | --- | --- |
| Neon/PostgreSQL | Banco de dados | `DATABASE_URL`, `DIRECT_URL` |
| Clerk | Login e sessão | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` |
| Stripe | Único plano mensal | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PLANO_MENSAL_PRICE_ID` |
| Evolution API | WhatsApp de cada profissional | `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_WEBHOOK_PUBLIC_URL` |
| Resend | E-mails | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `SUPPORT_EMAIL` |
| Turnstile | Proteção de entradas públicas | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` |
| Vercel Cron | Lembretes e limpeza | `CRON_SECRET` |

Google Agenda e Meta Cloud API estão fora do runtime do MVP. Não crie chaves para eles agora.

## Procedimento seguro

1. Crie a conta diretamente no site oficial do fornecedor.
2. Gere credenciais diferentes para desenvolvimento e produção.
3. Preencha o arquivo local `.env`, que é ignorado pelo Git.
4. Preencha as mesmas variáveis no ambiente correto da Vercel.
5. Execute `npm run secrets:scan` antes de cada commit.
6. Se um segredo aparecer em arquivo ou conversa, considere-o exposto e rotacione-o no fornecedor.

O arquivo `.env.example` contém somente nomes e exemplos sem valor real.
