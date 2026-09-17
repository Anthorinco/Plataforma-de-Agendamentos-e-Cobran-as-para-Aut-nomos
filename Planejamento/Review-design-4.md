# Review de design 4 — fechamento da revisão pública do agendaJá

**Data:** 17 de setembro de 2026. **Base:** código atual, `plano-redesign.md`, `Review-design-3.md` e nova inspeção do `localhost:3000`. **Entrega:** apenas este documento; nenhum código da aplicação foi alterado.

## Veredito

**As telas públicas vistas estão visualmente consistentes e próximas do padrão proposto.** A home tem hierarquia clara, CTA dominante e oferta compreensível; o diretório permite reconhecer nomes, cidade e avaliação; o perfil móvel coloca a reserva antes dos comentários completos. Preto/bege e azul/branco mantêm a mesma marca. Não há evidência que justifique outro redesign amplo.

Ainda há **duas pendências objetivas** antes de chamar a execução de fiel ao plano: a imagem principal da home não foi capturada da rota real do painel, e o resumo da reserva usa “sinal antecipado informado via Pix” antes de o cliente enviar o pedido ou informar pagamento. A legibilidade das miniaturas no celular é um ajuste de acabamento. O painel autenticado continua fora do alcance desta inspeção visual; portanto, este documento não aprova visualmente o SaaS inteiro.

## Método e limite

Reabri a home em **1440 px escuro** e **390 px claro**, o diretório em **1440 px escuro** e o perfil `/p/anthonitattoo` em **390 px claro**. Comparei a renderização com o código das telas, da consulta de avaliações e da reserva. Os screenshots locais exibem o indicador de desenvolvimento “1 Issue”; ele não foi tratado como defeito de produção. Não executei testes funcionais nem medi conversão ou contraste.

`/painel` redireciona para `/entrar` neste navegador sem sessão. As etapas de horário e dados da reserva, os diálogos e o painel foram avaliados pelo código, não por interação visual autenticada. As capturas antigas do usuário não substituem a interface atual dessas áreas.

## Correções confirmadas desde o Review 3

| Achado anterior | Estado atual | Evidência |
| --- | --- | --- |
| O sinal Pix parecia garantir a vaga antes da aprovação | **Corrigido na mensagem principal.** A área destacada agora explica que o sinal não confirma a vaga e que o profissional precisa conferir e aprovar. | `src/modulos/agenda/componentes/fluxo-reserva.tsx:631-650`. Resta ajustar o tempo verbal do rótulo. |
| Perfil calculava nota com apenas três comentários | **Corrigido no código.** A média e a contagem vêm de uma agregação de todas as avaliações, como no diretório; a lista continua mostrando três comentários recentes. | `src/modulos/perfis/acoes.ts:310-340`; `src/modulos/perfis/componentes/perfil-publico.tsx:140-175`. |
| Falha na consulta de comentários parecia ausência de avaliações | **Corrigido no código.** A seção mostra uma mensagem de indisponibilidade e deixa o agendamento disponível. | `src/app/p/[slug]/page.tsx:79-115`; `src/modulos/perfis/componentes/perfil-publico.tsx:90-129`. |
| Perfil da amostra mostrava rua sem cidade/UF | **Corrigido na tela.** Agora mostra a rua junto de Lagarto, SE, sem inventar o número ausente. | `src/modulos/perfis/componentes/perfil-publico.tsx:25-49`; captura móvel atual. |

Preserve essas correções, assim como a ordem móvel do perfil, o fuso explícito, a explicação de serviços incompatíveis, a distinção Stripe/Pix, os filtros do diretório e a entrada com a marca agendaJá.

## Pendências finais

### P1 — A demonstração do painel ainda não é uma captura da aplicação

Na home, a legenda diz corretamente **“Demonstração da interface do painel”** (`src/app/page.tsx:90-99`). As datas da imagem atual são futuras, e a ordem de pendências, atendimentos e finanças condiz com o código. Porém `scripts/gerar-prints-dashboard.mjs:12-143` constrói HTML separado e `:146-169` fotografa esse HTML; a imagem não mostra a rota autenticada `/painel`. O plano exige registros reais do produto em `Planejamento/plano-redesign.md:13` e a renovação do print em `:32`.

**Decisão para implementação:** capture `/painel` renderizado com conta de demonstração e dados consentidos, em claro e escuro. Preserve os arquivos atuais como versões anteriores. Não altere o painel para imitar a montagem. Se a equipe optar por manter uma ilustração, registre essa escolha como mudança explícita do plano; não chame a peça de captura real.

**Aceite:** quem compara a imagem com `/painel` reconhece estrutura, rótulos e estados do mesmo produto. A origem da imagem e o caráter demonstrativo dos dados ficam claros.

### P1 — O rótulo do sinal usa um estado que ainda não ocorreu

Antes de enviar a solicitação, o resumo da terceira etapa diz **“Sinal antecipado informado via Pix”** (`src/modulos/agenda/componentes/fluxo-reserva.tsx:631-650`). Nesse ponto, a pessoa apenas escolheu serviço e horário; a reserva ainda será criada ao enviar o formulário (`:770-793`). O aviso de pagamento é uma ação posterior na página de status, por meio de “Já fiz o Pix” (`src/modulos/agenda/componentes/painel-reserva-cliente.tsx:700-729`). A explicação nova sobre aprovação está correta, mas “informado” pode sugerir que o Pix já foi realizado ou comunicado.

**Decisão para implementação:** use no resumo um rótulo prospectivo, como **“Sinal Pix previsto”** ou **“Sinal Pix exigido pelo profissional”**, conforme a regra real do serviço. Reserve “pagamento informado” para depois da ação do cliente na página de status. Mantenha total, sinal, restante e a frase de aprovação humana.

**Aceite:** cada etapa usa um verbo compatível com seu estado: valor previsto antes do envio, Pix informado só após o cliente avisar, recebimento conferido apenas pelo profissional.

### P2 — Prints pequenos ainda servem mais como ambientação que como prova no celular

Em 390 px, o dashboard cabe na primeira dobra após o CTA, mas nomes, valores e ações dentro da imagem exigem ampliação. Agenda, catálogo e decisão repetem o padrão de tela inteira reduzida. As legendas e os textos ao redor melhoraram; a pessoa entende o benefício mesmo sem ler a imagem. O que falta é cumprir o pedido específico do plano de mostrar **recortes legíveis** (`Planejamento/plano-redesign.md:13` e `:93`).

**Decisão para implementação:** junto da captura real do painel, escolha um recorte por seção que deixe visível o fato anunciado: pendência, horário, regra de cobrança ou aprovação. Preserve os prints integrais existentes para contexto, sem criar telas ou dados fictícios.

**Aceite:** em 390 px, ao menos o detalhe destacado em cada seção é legível sem zoom. A legenda continua descrevendo o que a pessoa vê, sem depender do texto miúdo do screenshot.

## Conformidade final com o plano

| Critério | Estado |
| --- | --- |
| Identidade, tipografia, cores e CTAs | **Atendido nas telas públicas observadas.** |
| Busca e escolha do profissional | **Atendido na amostra observada.** Nomes, local e nota são reconhecíveis; o perfil móvel prioriza a reserva. |
| Regras de Pix e aprovação humana | **Atendido no conteúdo central, com ajuste pontual de vocabulário** no resumo anterior ao envio. |
| Avaliações verdadeiras e estados honestos | **Atendido no código.** Média total e falha de consulta têm tratamento separado. O cenário com mais de três comentários não foi exercitado no navegador. |
| Capturas reais e legíveis na home | **Parcial.** A peça do hero é uma demonstração manual; as miniaturas móveis continuam pequenas. |
| Painel e diálogos atuais | **Sem validação visual.** Requerem uma sessão autenticada; não marque esse critério como concluído a partir da demonstração. |

## Checklist mínimo de encerramento

- [ ] Troque o rótulo antecipado do sinal por uma expressão que não indique pagamento já informado.
- [ ] Capture a rota real `/painel` para a home nos dois temas, com dados demonstrativos claros e consentidos; preserve as imagens anteriores.
- [ ] Ajuste somente os enquadramentos necessários para que a prova principal de cada print seja legível em 390 px.
- [ ] Com sessão autorizada, confira ao vivo um painel com pendência, o estado vazio e um diálogo de decisão antes de declarar a experiência autenticada aprovada.

## Reavaliação final deste documento

Confrontei cada pendência do Review 3 com as telas e os arquivos atuais. Retirei os itens já resolvidos: promessa de vaga garantida, média calculada sobre três comentários, erro de avaliações tratado como vazio e localização sem cidade/UF. Mantive apenas uma diferença verificável em relação ao plano, um ajuste de vocabulário ligado ao estado real da reserva e a legibilidade dos prints no celular. As telas públicas têm uma base forte; nenhuma conclusão sobre conversão ou sobre o painel autenticado foi inferida de uma imagem demonstrativa.
