# Orientações para agentes

## Comunicação

- Explique mudanças de forma simples, considerando que o responsável pelo projeto é iniciante.
- Use português em nomes próprios do domínio, documentação, testes e mensagens.
- Preserve nomes obrigatórios de frameworks e serviços externos.

## Organização

- Mantenha o projeto como um monólito modular em Next.js.
- Organize regras por módulo de negócio em `src/modulos`.
- Cada módulo deve esconder sua implementação atrás de uma interface pequena e clara.
- Não crie camadas, adaptadores ou dependências antes de existir uma necessidade real.
- Componentes visuais compartilhados pertencem a `src/componentes`.
- Código realmente comum pertence a `src/compartilhado`; não transforme essa pasta em depósito genérico.

## Qualidade

- Use TypeScript estrito e evite `any`.
- Teste comportamento observável, não detalhes internos.
- Antes de entregar, execute `npm run check` e o teste E2E relevante.
- Nunca versione arquivos `.env`, chaves, tokens ou dados pessoais.
- Instale Clerk, Stripe, Resend, Sentry e Turnstile somente com a feature que usar cada integração.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
