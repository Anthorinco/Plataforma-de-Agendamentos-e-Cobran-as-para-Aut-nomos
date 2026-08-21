# Registro de auditoria do backend

Este arquivo é o controle contínuo. Cada linha deve apontar para evidência e teste observáveis.

| ID | Risco | Evidência | Correção | Teste | Status | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| BACK-001 | Webhook do WhatsApp sem autenticação | `src/app/api/webhooks/whatsapp/route.ts` | Autenticar por instância, limitar corpo e validar com Zod | Testes de webhook | Em execução | — |
| BACK-002 | Instância sem vínculo exclusivo | Uso anterior de `findFirst` | `IntegracaoWhatsApp` única por profissional | Teste de isolamento | Em execução | — |
| BACK-003 | Transições concorrentes de reserva | Leitura seguida de atualização | Ciclo transacional e histórico imutável | Testes PostgreSQL | Em execução | — |
| BACK-004 | Schema sem migração | Diferença entre migrações e schema | Migração incremental e comparação final | Teste de migração | Em execução | — |
| BACK-005 | Segredos em exemplos/documentos | Auditoria do checkout | Remoção, scanner e rotação externa | `npm run secrets:scan` | Parcial; rotação externa pendente | — |
| BACK-006 | Google oculto, mas ativo | Callback público anterior | Remover runtime, schema e variáveis | Busca e E2E | Em execução | — |
| BACK-007 | Replay/out-of-order do Stripe | Ausência de IDs persistidos | Inbox de eventos e relógio por assinatura | Testes de replay | Em execução | — |
| BACK-008 | Sucesso simulado de fornecedores | Fallback automático | Simulação explícita somente em desenvolvimento | Testes de configuração | Em execução | — |
| BACK-009 | Rate limit não atômico | `count` seguido de `create` | Contador atômico PostgreSQL + HMAC | Teste concorrente | Em execução | — |
| BACK-010 | CVE transitiva do Prisma | `npm audit --omit=dev` | Acompanhar correção sem downgrade cego | Auditoria de dependências | Exceção temporária a revisar | — |
