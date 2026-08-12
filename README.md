# SaaS Agendamentos

Base técnica de um SaaS brasileiro de agendamentos para profissionais de Tatuagem, Barbearia e Maquiagem.

Neste momento o projeto contém somente a fundação executável. As regras do produto estão documentadas em [`Planejamento/Arquitetura.md`](Planejamento/Arquitetura.md).

## Requisitos

- Node.js 24 LTS
- npm

Se você usa NVM, execute `nvm use` na raiz do projeto.

## Primeiros passos

1. Execute `npm install`.
2. Copie `.env.example` para `.env` e substitua somente as variáveis necessárias.
3. Execute `npm run dev`.
4. Abra `http://localhost:3000`.

O projeto inicial não precisa de banco nem de contas nos serviços externos para abrir a página neutra.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Inicia o ambiente local. |
| `npm run build` | Gera a versão de produção. |
| `npm run lint` | Procura problemas de qualidade no código. |
| `npm run typecheck` | Confere os tipos do TypeScript. |
| `npm test` | Executa os testes rápidos. |
| `npm run test:e2e` | Abre a aplicação e executa o teste no navegador. |
| `npm run prisma:validate` | Valida o arquivo do Prisma. |
| `npm run check` | Executa lint, tipos, testes rápidos e build. |

## O que ainda não existe

Não há autenticação, banco conectado, assinatura, agenda, diretório, notificações ou avaliações implementadas. Essas partes serão adicionadas módulo por módulo.
