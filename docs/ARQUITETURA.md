# Arquitetura

## Camadas e fluxo

O AgendaJá é um monólito Next.js com App Router. O alias `@/` aponta para `src/`.

Fluxo habitual: página/componente → Server Action (`acoes.ts`) → validação e autorização → regras/consultas do módulo → Prisma ou integração externa → `ResultadoAction<T>` → interface.

As Server Actions usam contratos de `src/compartilhado/contratos-action.ts`, esquemas Zod e o tratamento central de `validacao-action.ts`. Rotas HTTP em `src/app/api/` tratam webhooks, cron e exportação com suas próprias respostas HTTP.

Com `DATABASE_SHARDS_JSON`, a validação central também escolhe o banco por profissional, slug ou token. `obterPrisma()` é assíncrono; `obterPrismaDoBanco(id)` é reservado a tarefas que já selecionaram explicitamente o destino. O contexto usa `AsyncLocalStorage`, e o registro SQLite privado mantém atribuições estáveis e projeções globais. As transações de negócio ficam inteiras no PostgreSQL de origem; a sincronização dos índices ocorre depois do commit, com pendências recuperáveis pelo cron. Consulte [Neon e escala](NEON-E-ESCALA.md) e [Operação](OPERACAO.md#bancos-por-profissional).

| Local | O que colocar |
| --- | --- |
| `src/app/` | Composição de páginas, layouts, metadados e endpoints. |
| `src/modulos/<dominio>/` | Contratos, esquemas, ações, consultas e regras do domínio. |
| `src/modulos/<dominio>/componentes/` | Componentes usados pela funcionalidade. |
| `src/componentes/` | Componentes realmente compartilhados; `ui/` contém a base visual. |
| `src/componentes/publico/` | Cabeçalho, rodapé, estados de rota pública e shell de autenticação. |
| `src/componentes/tema/` | Provedor e botão de tema usados nas áreas pública e profissional. |
| `src/componentes/metricas/` | Consentimento e preferências de métricas. |
| `src/componentes/landing/` e `src/componentes/painel/` | Composição visual da home e elementos comuns do painel. |
| `src/compartilhado/` | Infraestrutura e utilitários comuns a vários módulos. |
| `src/gerado/prisma/` | Código gerado; nunca editar manualmente. |

`marca.tsx` e `estado-conteudo.tsx` ficam na raiz de `src/componentes/` por atenderem a vários contextos. Componentes exclusivos de um domínio permanecem em `src/modulos/<dominio>/componentes/`. Os testes seguem as mesmas áreas em `testes/unitarios/`; consulte o [mapa de testes](../testes/README.md).

## Módulos

| Módulo | Responsabilidade e pontos de entrada |
| --- | --- |
| `agenda` | Disponibilidade, reservas, alterações, agenda e exportação. `ciclo-reserva.ts` centraliza mutações; `calendario.ts` trata horários. |
| `perfis` | Cadastro profissional, publicação, categorias, cores, consultas e exclusão. |
| `servicos` | Oferta, preços, duração e combinação de serviços. |
| `assinaturas` | Planos, checkout e processamento de eventos Mercado Pago. |
| `clientes` | Histórico de clientes e observações internas do profissional. |
| `avaliacoes` | Avaliações e denúncias. |
| `notificacoes` | Fila persistente, lembretes, entrega e manutenção operacional. |
| `integracoes/whatsapp` | Cliente Evolution, conexão, eventos, sessão do bot e entrega de mensagens. |

## Pontos de entrada

- `/`: página institucional; `/profissionais`: diretório.
- `/p/[slug]`: perfil público e agendamento; `/reserva/[token]`: acompanhamento da reserva.
- `/entrar` e `/cadastro`: Clerk; `/painel` e subrotas: operação do profissional.
- `/api/webhooks/clerk`, `/api/webhooks/mercadopago`, `/api/webhooks/whatsapp`: eventos externos.
- `/api/cron/lembretes`: processamento periódico autenticado.
- `/api/painel/agenda.csv`: exportação autenticada da agenda.

`src/proxy.ts` integra o middleware Clerk e a CSP. A autorização de negócio também é feita nas ações/consultas: não confie apenas na visibilidade dos botões ou na proteção de rotas.

## Regras a preservar

- Dinheiro é representado em centavos inteiros (`DinheiroCentavos`), com formatação na apresentação.
- Datas de persistência e horários locais devem respeitar o fuso do perfil; use os utilitários do calendário.
- O fluxo público segue serviços → data/horário → dados do cliente.
- Alterações de reserva devem passar pelo ciclo central, preservando transações, histórico, idempotência e restrições SQL contra sobreposição.
- `ciclo-reserva.ts` grava notificações persistidas; `processar-lembretes.ts` controla tomada de trabalho, bloqueios e tentativas. O processamento imediato não substitui a fila recuperável.
- Webhooks devem manter autenticação e tratamento de eventos repetidos. Preserve a separação de registros de evento e entrega.
- Clerk identifica o usuário; as operações sobre perfis/reservas precisam conferir propriedade e permissão.
- A cobrança de assinatura do AgendaJá via Mercado Pago é diferente do registro de pagamento de um atendimento.

## Persistência

`prisma/schema.prisma` descreve o modelo. `prisma/migrations/` também contém regras que não se resumem ao schema, como a exclusão de sobreposição de reservas. O registro `ArquivoMigracaoStripe` preserva dados históricos da migração de provedor; o nome antigo não significa código descartável.

O cliente usa o adaptador PostgreSQL em `src/compartilhado/prisma.ts`. Não crie conexões paralelas por funcionalidade nem exponha objetos Prisma diretamente como contratos da interface.
