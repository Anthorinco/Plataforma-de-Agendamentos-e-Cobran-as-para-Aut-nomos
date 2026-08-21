# agendaJá

Monólito Next.js para reservas e assinaturas de profissionais individuais de Tatuagem, Barbearia e Maquiagem.

[`Planejamento/Arquitetura.md`](Planejamento/Arquitetura.md) é o contrato principal. O checklist de liberação fica em [`Planejamento/Checklist-Producao.md`](Planejamento/Checklist-Producao.md).

## Requisitos

- Node.js 24 LTS
- npm
- Docker, somente para os testes de integração PostgreSQL

Se você usa NVM, execute `nvm use` na raiz do projeto.

## Primeiros passos

1. Execute `npm ci`.
2. Copie `.env.example` para `.env` e substitua somente as variáveis necessárias.
3. Execute `npm run dev`.
4. Abra `http://localhost:3000`.

O site pode compilar sem ativar integrações externas. Operações reais exigem PostgreSQL e as credenciais correspondentes. O bot do WhatsApp fica desligado por padrão por meio de `WHATSAPP_BOT_ENABLED=false`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Inicia o ambiente local. |
| `npm run build` | Gera a versão de produção. |
| `npm run lint` | Procura problemas de qualidade no código. |
| `npm run typecheck` | Confere os tipos do TypeScript. |
| `npm test` | Executa os testes rápidos. |
| `npm run test:integracao` | Executa testes reais contra PostgreSQL Docker. |
| `npm run test:e2e` | Abre a aplicação e executa o teste no navegador. |
| `npm run prisma:validate` | Valida o arquivo do Prisma. |
| `npm run secrets:scan` | Impede que segredos conhecidos sejam versionados. |
| `npm run check` | Executa lint, tipos, testes rápidos e build. |

## Limites do primeiro piloto

Google Agenda e Meta Cloud API não fazem parte do runtime. Existe somente um plano mensal. A Evolution API é a única integração de WhatsApp e cada instância pertence a exatamente um profissional.
