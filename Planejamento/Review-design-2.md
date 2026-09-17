# Review de design 2 — agendaJá

**Data:** 17 de setembro de 2026. **Base:** `Planejamento/plano-redesign.md`, `Planejamento/Review-design.md`, código atual e interface renderizada em `http://localhost:3000`. **Escopo:** avaliação; nenhuma alteração de aplicação.

## Veredito

O produto tem uma direção visual coerente e já corrigiu quase todos os problemas objetivos do primeiro review. A home comunica a proposta sem excesso de efeitos, o diretório ficou legível e a entrada usa o nome agendaJá. **Ainda não está pronto para ser apresentado como implementação fiel do plano.** A principal prova visual da home é uma tela construída à parte, embora seja anunciada como captura real do painel; no celular, as miniaturas não permitem conferir o que prometem mostrar. Há também atrito específico na ordem do perfil público e na explicação de horários e serviços incompatíveis.

“Melhor forma possível” não pode ser afirmada apenas por inspeção visual: faltam uma sessão autenticada para ver o painel atual e dados de uso para comparar conversão. As prioridades abaixo são problemas observados ou divergências verificáveis, sem presumir ganho de conversão.

## O que foi observado

Abri no navegador a home em **1440 px, claro e escuro**, e **390 px, escuro**; o diretório em **1440 px e 390 px, escuro**; a entrada em **1440 px, escuro**; e o perfil `/p/anthonitattoo` em **1440 px, escuro**, e **390 px, claro**. Esperei o carregamento da entrada e do diretório antes do diagnóstico final. Conferi em seguida os componentes correspondentes no código. A inspeção foi visual e pontual, sem afirmar que fluxos completos, foco de teclado, contraste medido ou integrações foram testados.

`/painel` redireciona para `/entrar` sem sessão. Portanto, **não vi o painel autenticado atual nem seus diálogos ao vivo**. Para essas áreas, o julgamento abaixo está limitado ao código e à imagem antiga enviada pelo usuário. O indicador vermelho “1 Issue” e o selo “Development mode” estavam visíveis neste ambiente local; não há base para classificá-los como problemas de produção.

## Correções desde o primeiro review

| Ponto anterior | Estado agora | Evidência |
| --- | --- | --- |
| Print principal com ordem antiga | **Ordem atualizada, origem ainda inadequada.** | A home usa `dashboard-*-v3.webp` em `src/app/page.tsx:90-99`, com pendência, atendimentos e finanças nessa ordem. O arquivo novo foi gerado por `scripts/gerar-prints-dashboard.mjs`, não capturado do painel renderizado. |
| Rodapé confundia Stripe com Pix do atendimento | **Corrigido.** | O rodapé distingue assinatura processada via Stripe e Pix acertado diretamente com o profissional; `src/componentes/rodape-publico.tsx:16-30`. Preserve essa formulação. |
| Formulário de entrada dizia “SaaS Agendamentos” | **Corrigido no localhost.** | Depois de carregado, o Clerk exibe “para continuar no agendaJá”; `src/app/layout.tsx:57-75`. O selo de desenvolvimento é do ambiente local. |
| Nomes cortados e estrela sem avaliação no diretório | **Corrigido.** | Três colunas em 1440 px, nomes de até duas linhas e “Novo na plataforma” sem estrela; `src/modulos/perfis/componentes/diretorio-profissionais.tsx:96-126` e `:368`. |
| Texto de cancelamento pedia comparação de horários inexistente | **Corrigido no código.** | O diálogo distingue cancelamento de remarcação; `src/modulos/agenda/componentes/dialog-acao-reserva.tsx:87-100` e `:139-169`. Não foi possível abrir esse estado sem sessão. |
| Painel vazio sem próxima ação | **Corrigido no código.** | Há links para agenda completa e perfil público; `src/app/painel/page.tsx:168-189`. A aparência atual desse vazio não foi vista ao vivo. |
| Prova visual pequena e repetitiva na home | **Ainda parcial.** | A home mantém miniaturas do produto em hero, agenda, serviços e pagamento; os dois últimos permanecem em cartões simétricos; `src/app/page.tsx:83-100` e `:191-249`. |

## Achados ainda abertos

### P0 — A home chama de real uma prévia montada manualmente

**Evidência.** `src/app/page.tsx:97-99` diz “Visão real do painel”. Porém `scripts/gerar-prints-dashboard.mjs:12-31` cria HTML próprio, `:33-118` fixa nomes, estados e valores, e `:146-169` grava os arquivos da home a partir desse HTML. A imagem não comprova como `/painel` está renderizando hoje. Os exemplos ainda mostram **1º de setembro de 2026 como pendência futura**, e **31 de agosto e 3 de setembro de 2026 como próximos atendimentos**, embora esta revisão seja de 17 de setembro. A primeira data contradiz até a legenda “datas futuras” da própria prévia.

**Direção.** Substitua o par v3 por captura da rota real `/painel` em uma sessão de demonstração controlada, com dados consentidos e datas futuras coerentes, nos dois temas. Preserve os arquivos anteriores. Se não houver como capturar o painel verdadeiro, retire a afirmação “visão real” e não apresente a montagem como prova do produto. Não reproduza manualmente componentes para obter a imagem.

**Aceite.** Print, legenda e interface autenticada correspondem em ordem, rótulos, estados e datas; nenhum dado fixo vencido aparece como compromisso futuro. Este é o bloqueio principal para considerar a home fiel ao `plano-redesign.md`.

### P1 — As capturas da home são difíceis de ler no tamanho em que aparecem

**Evidência.** Em 390 px, a prévia do painel entra na primeira dobra, mas textos internos, valores e controles viram detalhe microscópico. Os registros da agenda e dos serviços também mostram telas quase inteiras em largura pequena. O recorte ampliado do pagamento melhora o foco, porém mantém a mesma apresentação em cartão do bloco de serviços. `MolduraProduto` usa por padrão uma proporção ampla e coloca a captura como imagem; `src/componentes/landing/moldura-produto.tsx:17-53`. A legenda descreve o assunto, mas não torna legíveis os dados que aparecem dentro da imagem. A W3C recomenda alternativas textuais para conteúdo visual informativo; isso não substitui um enquadramento útil para quem vê a página. [Referência: W3C, conteúdo não textual](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content).

**Direção.** Depois de capturar telas verdadeiras, mostre em cada seção somente o trecho que comprova sua promessa: a decisão pendente, um horário na agenda, preço e cobrança do serviço, ou a conferência do Pix. Faça a legenda dizer o fato visível nesse recorte. Diferencie a composição de serviços e pagamento sem adicionar decoração ou uma interface inventada. No celular, priorize um detalhe legível por seção; mantenha o contexto geral em texto.

**Aceite.** Uma pessoa em 390 px identifica o fato principal de cada imagem sem ampliar a página. A home continua compreensível se as imagens não carregarem ou não puderem ser vistas.

### P1 — No perfil móvel, a reserva começa depois das avaliações completas

**Evidência.** No perfil real aberto em 390 px, o botão “Agendar online” aparece cedo, mas o formulário só começa depois da biografia e de três avaliações completas, perto do fim da primeira tela. A ordem é estrutural: `ResumoPerfilPublico` reúne biografia e avaliações em `src/modulos/perfis/componentes/perfil-publico.tsx:81-155`, antes de `FluxoReserva` em `src/app/p/[slug]/page.tsx:83-93`. O atalho por âncora atenua o problema para quem o usa, mas a leitura normal da página atravessa os depoimentos antes de chegar aos serviços.

**Direção.** Em telas estreitas, apresente nome, local e um resumo curto de confiança, seguido do agendamento; deixe as avaliações completas depois da área de reserva ou atrás de uma expansão clara. Preserve as avaliações verdadeiras e a coluna lateral fixa no desktop. Não mova a reserva para um modal.

**Aceite.** Em 390 px, o começo da escolha de serviço fica visível logo após o resumo do profissional ou é alcançado por uma ação evidente sem exigir atravessar todas as avaliações. O desktop conserva a leitura em duas colunas.

### P1 — Os horários usam o fuso correto, mas não dizem de quem é esse horário

**Evidência.** O fluxo formata os horários com `fusoHorario` em `src/modulos/agenda/componentes/fluxo-reserva.tsx:450` e `:528-535`, porém não apresenta ao cliente um rótulo explícito de fuso na escolha ou na revisão. O diretório reúne profissionais de cidades diferentes; o local mostrado no perfil não garante que a pessoa interprete a hora corretamente. O plano exige informar o horário no fuso do profissional.

**Direção.** Mostre, junto dos horários livres e no resumo final, que a hora exibida é a hora local do profissional. Use uma descrição humana baseada no local e no fuso real do perfil; evite sigla fixa para todos os profissionais.

**Aceite.** Antes de enviar o pedido, uma pessoa de outra cidade consegue dizer a qual local pertence a hora escolhida, sem deduzi-lo do endereço em outra parte da página.

### P2 — Serviços incompatíveis ficam indisponíveis sem explicação

**Evidência.** Ao selecionar um serviço, opções com outro `tipoLocal` são desabilitadas e recebem opacidade reduzida; `src/modulos/agenda/componentes/fluxo-reserva.tsx:258-284`. O cartão não explica por que não pode ser combinado. A regra de seleção múltipla está correta; falta comunicar a restrição no momento em que ela aparece.

**Direção.** Acrescente uma explicação curta ao estado indisponível, ligada ao tipo de atendimento selecionado, e mantenha o texto perceptível para quem usa teclado ou leitor de tela. Preserve a regra atual de incompatibilidade.

**Aceite.** Quem tenta combinar serviços de locais distintos entende o motivo do bloqueio e sabe que pode trocar a seleção inicial.

### P2 — A amostra de perfil usada no diretório precisa de conteúdo completo

**Evidência.** `/p/anthonitattoo` mostra avatar padrão e endereço terminado em “nº”, sem número. Isso vem dos dados do perfil, não da composição visual (`src/modulos/perfis/componentes/perfil-publico.tsx:38-69`). Em uma página pública de agendamento, a lacuna torna menos confiáveis os detalhes do atendimento presencial.

**Direção.** Corrija o dado na origem para esse perfil, ou mostre apenas o trecho de endereço realmente informado. Use foto autêntica quando o profissional a fornecer; mantenha o avatar de reserva quando não houver foto. Não gere imagem de uma pessoa inexistente para preencher a lacuna.

**Aceite.** O perfil público não exibe fragmentos de endereço que pareçam incompletos. Este item é qualidade de conteúdo, não motivo para reconstruir o componente.

## Conformidade com o plano

| Critério de `plano-redesign.md` | Estado da revisão 2 |
| --- | --- |
| Identidade, fontes, cores semânticas e dois temas | **Atendido nas telas públicas vistas.** Claro azul/branco e escuro carvão/bege seguem a marca. Não há evidência suficiente para certificar contraste de todos os estados. |
| Hero com promessa, ação principal e teste claro | **Atendido.** Em 390 px, título, CTA e condição de 14 dias aparecem antes da imagem. |
| Prova do produto com capturas reais e legíveis | **Não atendido.** A prévia principal é gerada por HTML separado; as miniaturas são pequenas e a composição final ainda se repete. |
| Diretório e perfil que ajudem a escolher e reservar | **Parcial.** Diretório melhorou; no perfil móvel, avaliações completas vêm antes da escolha do serviço. |
| Reserva em três etapas, pagamento e aprovação humana | **Preservado no código e na primeira etapa vista.** Fuso não é nomeado ao cliente; estados posteriores não foram percorridos visualmente. |
| Pendências antes de métricas e decisões contextualizadas | **Atendido no código.** A nova prévia segue a ordem, mas não comprova o painel real. Diálogos e painel exigem sessão para validação visual. |

## Sequência de correção para o agente de implementação

- [ ] Trate a prévia do painel como prioridade de confiança: capture `/painel` real com sessão e dados de demonstração coerentes; preserve as imagens anteriores e remova a afirmação “visão real” até que isso esteja feito.
- [ ] Refaça apenas os enquadramentos necessários na home, com um fato legível por imagem em 390 px e legendas que transmitam esse fato em texto.
- [ ] Reordene o perfil em 390 px para que a escolha de serviço venha antes das avaliações completas; mantenha a lateral do desktop e as avaliações existentes.
- [ ] Identifique o fuso local do profissional na seleção de horário e na revisão, sem alterar a regra que calcula disponibilidade.
- [ ] Explique a incompatibilidade quando uma combinação de serviços estiver desabilitada.
- [ ] Corrija apenas o conteúdo incompleto do perfil de amostra; não substitua dados reais por material fictício.
- [ ] Com sessão autorizada, confira visualmente um painel com pendência, o vazio do painel e um diálogo de cancelamento; registre o que de fato aparece antes de declarar essas áreas concluídas.

## Reavaliação final

Revisei os achados contra o primeiro review e retirei os itens já resolvidos: Stripe/Pix, nome no Clerk, nomes do diretório, estrela sem avaliação, texto do cancelamento e próxima ação no painel vazio. Reclassifiquei o print do dashboard porque o problema atual não é mais a ordem da hierarquia: é a apresentação de uma composição manual como captura real, agravada por datas vencidas. Mantive as demais recomendações apenas onde há uma tela vista ou uma condição verificável no código. Assim, a próxima implementação pode preservar o que está bom e atacar as divergências que ainda afetam clareza e confiança.
