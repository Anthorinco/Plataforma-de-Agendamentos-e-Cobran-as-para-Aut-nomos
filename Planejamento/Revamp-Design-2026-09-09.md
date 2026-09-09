# Revamp de design do agendaJá

Implementação baseada em `Auditoria-Design-SaaS-2026-09-09.md`.

## Resultado por superfície

| Área da auditoria | Mudança entregue |
| --- | --- |
| Marca e superfícies (D-01 a D-03) | Símbolo único em navy/bege, sem glow; SVGs estáticos alinhados; raios de controle, agrupamento e destaque definidos nos tokens; cards sem sombra; estados agrupados em atenção, sucesso, neutro e erro. |
| Oferta e linguagem (D-04, D-05, D-07) | Cadastro com o mesmo CTA; teste de 14 dias após salvar o perfil separado do reembolso de 7 dias após a contratação; preço reutiliza `PLANO_MENSAL`; retirada de emojis decorativos e revisão de rótulos. |
| Landing | Hero focado no controle das reservas; prova com prints existentes; sequência de funcionamento; preço com uma ação; print do plano disponível por expansão; header compacto também em tablet. |
| Autenticação | Shell compartilhado com marca, tema, retorno ao site, contexto de cadastro/login e links de suporte; formulário Clerk utiliza os tokens do produto. |
| Diretório e perfil público | Busca e cidade antes de categoria; “Ver perfil” nos resultados; skeleton próximo do card real; nome longo pode quebrar; agendamento online priorizado e WhatsApp secundário; metadados usam conteúdo real do perfil. |
| Reserva do cliente | Etapas curtas, rodapés empilhados no celular, solicitação nomeada sem prometer confirmação imediata; status e pagamento agrupados; instruções legíveis; detalhes e ações secundárias com menor peso. |
| Dashboard e agenda | Pendências antes do acompanhamento; métricas em uma superfície; links de atendimento com indicação de navegação; pendências com linguagem comum; ausência de pulse decorativo; hoje destacado; colunas compatíveis com a largura; vazio filtrado com ação de limpar. |
| Serviços | Menos colunas, preço e duração agrupados, rótulo “Aceita reservas”, opções de cobrança sem numeração e salvamento acessível no modal. |
| Perfil profissional | Seções recolhíveis mantendo campos montados; regras avançadas recolhidas; salvamento durante a rolagem; progresso baseado nas pendências retornadas pelo servidor; links para resolver pendências; erro reabre e foca a seção do campo. O salvamento continua integral, conforme a Action existente. |
| Plano | Estado atual e próxima ação dominam a tela; assinaturas existentes vão ao portal; teste/inativa oferecem contratação; benefícios recolhíveis; cancelamento mostra “Acesso até”. |
| Integrações | Consentimento com tom de atenção; QR antes dos detalhes operacionais, instruções de leitura e hierarquia entre gerar/verificar; desconexão secundária; controles de bot preservados. |
| Suporte e estados | Bloqueio por plano com ação para regularização; carregamento do painel aproxima pendências, lista e métricas; erro público inclui rodapé; contato prioriza suporte; documentos legais receberam índices de navegação. |

## Verificação

Por solicitação do usuário, a validação de encerramento ficou limitada ao lint. Os resultados abaixo foram obtidos antes dessa orientação; não foram executados novos testes após ela.

- `npm run check`: lint, tipos, Prisma, 229 testes em 42 arquivos e build aprovados.
- Após os ajustes de contraste e responsividade: tipos, build e 50 testes focados aprovados.
- E2E da aplicação: 22 aprovados, 2 ignorados por dependerem de sessão e integração WhatsApp dedicadas. Inclui entrada/cadastro com Clerk renderizado, acessibilidade e larguras de 320, 390, 768, 1024 e 1440 px.
- Quatro snapshots da landing atualizados, sem ocultar links de autenticação.
- Componentes internos em prévia local isolada: 80 combinações de oito telas, dois temas e cinco larguras (320, 390, 768, 1280 e 1440 px), sem transbordamento horizontal ou erro JavaScript; axe sem violações graves/críticas nas verificações claro/escuro de 390 px.
- Interações na prévia: campos preservados ao recolher seções, seção correta reaberta após erro, confirmação desabilitada em somente leitura e passagem de serviços para horário.
- Revisão manual do diff: contratos, permissões, ações de domínio, datas no fuso do profissional e valores em centavos preservados.

O Playwright usa `localhost` tanto na origem quanto no servidor. A combinação anterior com `127.0.0.1` provocava proxy circular para a origem interna `localhost` do Clerk nesta versão; a configuração alinhada retornou HTTP 200 e permitiu executar a suíte.

## Limites da evidência

As telas internas foram verificadas com componentes reais e dados simulados, sem autenticar um profissional nem alterar o banco. Isso não equivale a um E2E autenticado com Clerk `storageState` e banco isolado. A integração WhatsApp real, pagamentos Stripe e Safari continuam dependentes de seus ambientes de teste. Não houve deploy.

Os prints usados na landing são os arquivos reais já presentes em `public/prints`; retratam a versão anterior das telas internas. Os snapshots novos verificam a composição atual da landing. Uma nova sessão autenticada permitirá renovar também esses prints do produto.
