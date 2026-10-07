# Testes do AgendaJá

Execute os comandos a partir da raiz do repositório. A separação entre unitários, integração PostgreSQL e navegador permanece nas configurações Vitest e Playwright da raiz.

| Pasta | Responsabilidade |
| --- | --- |
| `unitarios/agenda/` | Calendário, disponibilidade, contratos e fluxo de reserva. |
| `unitarios/assinaturas/` | Ações e processamento Mercado Pago. |
| `unitarios/perfis/` e `unitarios/servicos/` | Cadastro, categorias, contratos de oferta e regras de perfil. |
| `unitarios/notificacoes/` | Fila, lembretes e entregas. |
| `unitarios/integracoes/` | Ações, bot e entrega WhatsApp. |
| `unitarios/compartilhado/` | Utilitários, contratos comuns, limites e adaptadores HTTP. |
| `unitarios/interface/` | Componentes, consentimento e contexto do painel. |
| `unitarios/http/` | Webhooks, cron e proxy de rotas. |
| `unitarios/concorrencia/` | Cenários de execução simultânea por domínio. |
| `integracao/` | Persistência e concorrência com PostgreSQL real descartável. |
| `e2e/` | Fluxos no navegador e snapshots vinculados às specs. |
| `suporte/` | Stubs compartilhados, como `server-only.ts`. |

`vitest.config.ts` já seleciona `testes/unitarios/**/*.test.ts`, incluindo as subpastas. O agrupamento de concorrência facilita a seleção por caminho; esses arquivos continuam na suíte unitária existente.

Para uma mudança de organização, comece por `npm run lint`. Quando houver mudança de regra, escolha o arquivo ou a área relacionada:

```sh
npm test -- testes/unitarios/compartilhado/telefone.test.ts
npm test -- testes/unitarios/agenda
```

Use `@/` para importar a aplicação nos testes. Mocks e imports dinâmicos devem apontar para o mesmo módulo que o código testado.

`npm run test:integracao` usa o runner de `scripts/qualidade/`, Docker e `docker-compose.test.yml` na raiz; recria bancos descartáveis. `npm run test:e2e` usa Playwright e pode exigir estado autenticado privado. Não mova snapshots sem atualizar sua spec e a configuração correspondente.
