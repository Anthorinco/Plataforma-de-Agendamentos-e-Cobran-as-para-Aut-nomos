# O que falta para o piloto

O projeto ainda não está pronto para receber clientes pagantes. Esta lista evita que uma tela existente seja confundida com uma integração validada em produção.

## Bloqueios externos

- rotacionar a chave global da Evolution e o `CRON_SECRET`;
- substituir o Quick Tunnel por um Cloudflare Named Tunnel;
- aplicar o checklist de segurança da VPS;
- instalar Docker no ambiente de validação e testar as migrações em banco vazio e atualizado;
- configurar credenciais reais de Clerk, Neon, Stripe, Resend e Turnstile;
- criar somente um preço mensal no Stripe;
- fazer backup e testar a restauração antes de migrar banco compartilhado;
- revisar juridicamente cancelamento, remarcação, retenção e direito de arrependimento.

## Gates do repositório

Use Node.js 24 e execute:

```text
npm ci
npm run lint
npm run typecheck
npm run prisma:validate
npm run test
npm run test:integracao
npm run test:e2e
npm run build
npm audit --omit=dev
npm run secrets:scan
git diff --check
```

O bot permanece desligado por padrão. Google Agenda e Meta Cloud API não fazem parte do runtime do primeiro piloto.
