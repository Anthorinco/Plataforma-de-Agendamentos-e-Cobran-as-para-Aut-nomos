<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- ai-memory:start -->
## Long-term memory (ai-memory)

Este projeto utiliza o [ai-memory](https://github.com/akitaonrails/ai-memory) para contexto contínuo compartilhado entre agentes (Codex e Antigravity).
- Workspace: `default`
- Project: `agendaja`
- Ferramentas MCP ativas: `memory_query`, `memory_read_page`, `memory_write_page`, `memory_handoff_accept`.
- Antes de implementar novas features ou alterações críticas de banco/pagamentos, consulte `memory_query` para resgatar decisões arquiteturais anteriores.
<!-- ai-memory:end -->
