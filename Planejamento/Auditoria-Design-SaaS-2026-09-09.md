# Auditoria de design do SaaS agendaJá

Data da auditoria: 09 de setembro de 2026
Escopo: identidade visual, landing page, diretório, perfil público, reserva, painel profissional, agenda, serviços, perfil, plano, integrações, autenticação, estados e conteúdo visual.
Status: somente auditoria. Nenhum arquivo de aplicação, banco de dados ou configuração foi alterado.

## Design Read

Reading this as: redesign - preserve um SaaS B2B2C para profissionais autônomos e seus clientes, com uma personalidade profissional, acolhedora e contemporânea, usando confiança e clareza operacional como diferenciais.

| Superfície | VARIANCE | MOTION | DENSITY | Direção |
| --- | ---: | ---: | ---: | --- |
| Marketing público | 5/7 | 2/7 | 3/7 | Mais personalidade e composição editorial, sem abandonar a clareza do produto real. |
| Perfil e reserva pública | 3/7 | 2/7 | 4/7 | Jornada calma, hierarquia nítida e confiança antes de ornamentação. |
| Painel profissional | 2/7 | 1/7 | 5/7 | Previsibilidade, leitura rápida e ação prioritária. |
| Autenticação, suporte e estados de erro | 2/7 | 1/7 | 2/7 | Identidade contínua, linguagem humana e recuperação evidente. |

As regras de landing page usadas aqui não foram aplicadas literalmente ao calendário ou às telas operacionais. O painel precisa ser denso quando a tarefa exige isso; o problema observado é a densidade sem hierarquia, não a existência de informação.

## Resumo executivo

O agendaJá possui uma base visual melhor do que um protótipo: há tipografia definida, tokens de tema claro e escuro, screenshots reais do produto, navegação responsiva, foco visível e uma linguagem de ações de domínio relativamente clara. A landing também evita o erro de inventar dashboards em HTML: ela mostra o produto real.

O conjunto, porém, ainda parece montado a partir de uma biblioteca de componentes consistente apenas localmente. Entre rotas, a personalidade se dilui em cartões, alertas, bordas, badges e cores de estado. O produto precisa de uma camada de direção visual transversal, não de mais elementos decorativos.

Os problemas de maior impacto são:

- uma promessa comercial percebida como contraditória: 7 dias de garantia na landing contra 14 dias de teste em uma tela do painel;
- autenticação sem o mesmo shell visual do restante do produto;
- logo multicolorido com glow neon que não conversa com o sistema navy/branco e preto/bege;
- excesso de cores para estados e canais, especialmente em agenda, assinatura e WhatsApp;
- landing longa e repetitiva, com a mesma moldura de screenshot repetida em quase todos os momentos;
- dois caminhos de agendamento competindo no perfil público: agendamento online e WhatsApp;
- painel com urgências repetidas em dashboard e agenda, além de agenda operacional muito carregada;
- formulário de perfil longo demais, com três blocos de igual peso e uma única ação de salvar ao final;
- textos, capitalização, emojis e affordances que variam sem uma regra de voz clara.

## O que está funcionando e deve ser preservado

| Fundamento | Evidência | Decisão |
| --- | --- | --- |
| Tipografia própria | Archivo para títulos e Source Sans 3 para corpo em [layout.tsx:12](/home/anthoni/Coding/AgendaJÁ/src/app/layout.tsx:12) e [layout.tsx:17](/home/anthoni/Coding/AgendaJÁ/src/app/layout.tsx:17). | Preservar. Ela dá contraste suficiente sem precisar de mais estilos chamativos. |
| Tema com identidades relacionadas | Tokens claros navy/branco e escuros preto/bege em [globals.css:6](/home/anthoni/Coding/AgendaJÁ/src/app/globals.css:6) e [globals.css:30](/home/anthoni/Coding/AgendaJÁ/src/app/globals.css:30). | Preservar a relação claro/escuro e impedir que o dark mode vire uma segunda marca. |
| Produto real como prova | A home usa prints reais de dashboard, agenda, pagamento, serviços e plano em [page.tsx:90](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:90) e [page.tsx:164](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:164). | Preservar. É uma vantagem de credibilidade. |
| Ação pendente exposta | O painel coloca reservas aguardando confirmação antes dos demais conteúdos e oferece Confirmar/Recusar em [reservas-pendentes.tsx:67](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/reservas-pendentes.tsx:67). | Preservar a orientação para a próxima ação. |
| Navegação simples do painel | As cinco áreas principais são Início, Agenda, Serviços, Perfil e Plano em [navegacao-painel.tsx:12](/home/anthoni/Coding/AgendaJÁ/src/componentes/painel/navegacao-painel.tsx:12), inclusive na barra móvel em [navegacao-painel.tsx:69](/home/anthoni/Coding/AgendaJÁ/src/componentes/painel/navegacao-painel.tsx:69). | Preservar. A integração opcional deve continuar subordinada a essa navegação. |
| Baseline de acessibilidade visual | Foco visível, alvos móveis de pelo menos 44 px e redução de movimento em [globals.css:100](/home/anthoni/Coding/AgendaJÁ/src/app/globals.css:100) e [globals.css:136](/home/anthoni/Coding/AgendaJÁ/src/app/globals.css:136). | Preservar durante qualquer revisão visual. |
| Movimento contido | A animação está concentrada na home e há suporte a prefers-reduced-motion em [globals.css:148](/home/anthoni/Coding/AgendaJÁ/src/app/globals.css:148). | Preservar a contenção. Não adicionar parallax, contadores ou animações de celebração sem necessidade. |

## Limites e método

Esta foi uma auditoria de design, não uma implementação:

- inspeção estática das rotas públicas, do painel e dos componentes compartilhados;
- leitura dos tokens, primitives e componentes de domínio;
- inspeção visual dos snapshots claro/escuro em 390 px e 1440 px existentes em testes/e2e/qualidade-publica.spec.ts-snapshots;
- comparação entre o código atual e a cobertura de screenshots declarada em [qualidade-publica.spec.ts:108](/home/anthoni/Coding/AgendaJÁ/testes/e2e/qualidade-publica.spec.ts:108);
- nenhuma nova execução de build, E2E ou atualização de snapshot foi feita nesta auditoria.

As quatro imagens da landing são úteis para avaliar a direção visual, mas não são uma fotografia completa do código atual. O histórico mostra que elas foram atualizadas em um commit anterior à inclusão da seção de preços, enquanto o código atual possui essa seção em [page.tsx:205](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:205). Portanto, o veredito visual da landing deve ser confirmado novamente com screenshots atuais antes de qualquer decisão final.

A cobertura pública também esconde os links de autenticação no snapshot em [qualidade-publica.spec.ts:123](/home/anthoni/Coding/AgendaJÁ/testes/e2e/qualidade-publica.spec.ts:123). Isso deixa a avaliação da landing sem a parte real do header para usuários deslogados. O perfil público é testado condicionalmente conforme o banco local em [qualidade-publica.spec.ts:152](/home/anthoni/Coding/AgendaJÁ/testes/e2e/qualidade-publica.spec.ts:152); não há nesta auditoria uma validação visual autenticada do painel com dados reais.

## Achados transversais

### D-01 - A marca visual se divide entre o sistema e o logo

**Prioridade: P1, alto impacto de percepção.**

Os tokens do produto sugerem uma direção sóbria: navy e branco no claro, preto e bege no escuro. O logo, porém, usa gradientes azul, ciano e verde no claro, versões ainda mais saturadas no escuro e um glow neon em [logo-simbolo.tsx:24](/home/anthoni/Coding/AgendaJÁ/src/componentes/logo-simbolo.tsx:24) e [logo-simbolo.tsx:65](/home/anthoni/Coding/AgendaJÁ/src/componentes/logo-simbolo.tsx:65).

**Impacto**

- o dark mode parece pertencer a uma marca tecnológica diferente da interface bege;
- a primeira cor forte da página é o logo, não a ação ou o conteúdo;
- verde, ciano e azul aparecem no logo sem a mesma semântica que possuem no produto;
- a existência de logo inline e arquivos estáticos em public/logo.svg, public/logo-light.svg e public/logo-dark.svg cria risco de deriva de identidade.

**Direção recomendada**

Fixar uma versão principal do símbolo e estabelecer se o gradiente é uma assinatura de marketing ou um elemento global. Para o produto, usar um mark estável que tenha contraste nos dois temas. O glow deve ser retirado ou reservado a um momento muito específico, não aplicado como comportamento padrão do logo escuro.

### D-02 - O sistema de forma e elevação não está documentado nem visualmente travado

**Prioridade: P1, impacto acumulativo.**

O token global define um raio base em [globals.css:27](/home/anthoni/Coding/AgendaJÁ/src/app/globals.css:27), mas a interface alterna entre controles rounded-md, cards rounded-xl, blocos de landing rounded-2xl e molduras com ring, blur e shadow-xl. Os primitives também têm decisões próprias: Card usa rounded-xl e shadow-sm em [card.tsx:5](/home/anthoni/Coding/AgendaJÁ/src/componentes/ui/card.tsx:5), enquanto Button usa rounded-md e whitespace-nowrap em [button.tsx:7](/home/anthoni/Coding/AgendaJÁ/src/componentes/ui/button.tsx:7).

**Impacto**

- a leitura é de vários níveis de design sobrepostos;
- a landing parece mais arredondada e elevada do que o painel;
- alguns estados usam sombra, outros usam borda, outros usam borda lateral, sem uma regra aparente;
- o mesmo tipo de superfície tem tratamento diferente entre perfil, agenda, assinatura e reserva.

**Direção recomendada**

Definir três níveis de superfície e três níveis de forma, por exemplo: controle, bloco agrupador e destaque. Cada um precisa ter regra de raio, borda e sombra. Evitar que cada tela escolha livremente entre rounded-xl, rounded-2xl, shadow-sm e shadow-xl.

### D-03 - A paleta semântica virou um arco-íris operacional

**Prioridade: P1, impacto de leitura e acessibilidade cognitiva.**

Há nove estados de reserva, cada um com uma família cromática própria, de amber, blue e emerald a violet, rose, slate, orange, teal e red em [estado-reserva.tsx:27](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/estado-reserva.tsx:27). A assinatura adiciona azul, verde, âmbar, violeta e rosa em [painel-assinatura.tsx:37](/home/anthoni/Coding/AgendaJÁ/src/modulos/assinaturas/componentes/painel-assinatura.tsx:37). A agenda também usa verde, âmbar e azul para métricas em [agenda-profissional.tsx:280](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/agenda-profissional.tsx:280).

**Impacto**

- a cor deixa de indicar prioridade e passa apenas a catalogar estados;
- a mesma tela pode apresentar cor de marca, cor de canal, cor de pagamento, cor de reserva e cor de erro;
- usuários precisam reaprender o significado das cores em cada módulo;
- estados próximos visualmente podem ser difíceis de comparar, principalmente no calendário cheio.

**Direção recomendada**

Reduzir a taxonomia visual para poucos grupos semânticos: ação pendente, sucesso/confirmado, informação/neutro e bloqueio/erro. O texto e o ícone devem carregar o significado; a cor deve reforçar, não ser o único identificador. Verde de WhatsApp deve aparecer apenas quando a ação realmente é WhatsApp, não como uma segunda cor de sucesso genérica.

### D-04 - A oferta comercial não é consistente entre as superfícies

**Prioridade: P0, impacto direto em confiança.**

A landing apresenta “Começar com 7 dias de garantia” e “Garantia incondicional de 7 dias” em [page.tsx:276](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:276). A tela de plano para quem ainda não possui perfil afirma que o teste grátis terá 14 dias em [assinatura/page.tsx:49](/home/anthoni/Coding/AgendaJÁ/src/app/painel/assinatura/page.tsx:49). A tela de assinatura chama o estado de “Período de Teste Grátis” em [painel-assinatura.tsx:43](/home/anthoni/Coding/AgendaJÁ/src/modulos/assinaturas/componentes/painel-assinatura.tsx:43).

Garantia legal e período de teste podem ser conceitos diferentes no negócio, mas hoje a interface não explica essa diferença. Para a pessoa usuária, a promessa parece contraditória.

**Impacto**

- risco de abandono no checkout;
- aparência de promessa comercial desatualizada ou pouco confiável;
- dificuldade para suporte explicar qual prazo realmente se aplica;
- fragilidade em qualquer anúncio ou campanha que use uma das duas mensagens.

**Direção recomendada**

Decidir uma nomenclatura e um conjunto de prazos oficialmente válidos. Depois, usar a mesma hierarquia em landing, cadastro, painel, plano, reembolso e mensagens de checkout. Se existirem teste e garantia simultaneamente, apresentar ambos como conceitos separados, com início, duração e condição explícitos.

### D-05 - Há muitas palavras para a mesma intenção de conversão

**Prioridade: P1, impacto de clareza.**

“Criar meu perfil grátis” aparece no header, no hero e no CTA final em [cabecalho-publico.tsx:47](/home/anthoni/Coding/AgendaJÁ/src/componentes/cabecalho-publico.tsx:47) e [page.tsx:361](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:361). Na página de contato, a mesma intenção vira “Começar a Usar Gratuitamente” em [contato/page.tsx:97](/home/anthoni/Coding/AgendaJÁ/src/app/contato/page.tsx:97). No rodapé, vira “Criar Conta” em [rodape-publico.tsx:55](/home/anthoni/Coding/AgendaJÁ/src/componentes/rodape-publico.tsx:55). O preço adiciona ainda “Começar com 7 dias de garantia” em [page.tsx:277](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:277).

**Impacto**

- a pessoa pode interpretar CTAs equivalentes como ofertas diferentes;
- a hierarquia da página perde força porque há vários rótulos para iniciar o mesmo percurso;
- “perfil”, “conta”, “uso gratuito” e “garantia” misturam objeto da ação com condição comercial.

**Direção recomendada**

Definir uma frase principal para o ato de cadastro e uma variação apenas quando a condição comercial precisar ser destacada. O CTA deve nomear a ação; a garantia ou teste deve ficar como informação de apoio, não alterar a ação em cada seção.

### D-06 - Estados de erro, vazio e carregamento ainda são genéricos demais

**Prioridade: P1, impacto de recuperação.**

O componente compartilhado de erro usa sempre o título “Ops! Ocorreu um problema”, uma mensagem livre e a mesma dica com emoji para recarregar ou conferir informações em [estado-conteudo.tsx:32](/home/anthoni/Coding/AgendaJÁ/src/componentes/estado-conteudo.tsx:32). O vazio usa uma caixa tracejada sem arredondamento em [estado-conteudo.tsx:14](/home/anthoni/Coding/AgendaJÁ/src/componentes/estado-conteudo.tsx:14). O loading do painel é composto por um cabeçalho genérico, três retângulos e um bloco final em [loading.tsx:3](/home/anthoni/Coding/AgendaJÁ/src/app/painel/loading.tsx:3), sem refletir a possibilidade de alerta de pendências, métricas ou lista de atendimentos.

**Impacto**

- erro de rede, erro de permissão, modo somente leitura e erro de regra de negócio parecem a mesma coisa;
- a pessoa recebe uma instrução de recarregar mesmo quando precisa corrigir dados ou regularizar o plano;
- o layout muda bastante quando o conteúdo chega;
- o visual de vazio não pertence claramente ao mesmo sistema de cards.

**Direção recomendada**

Separar visualmente pelo menos: carregando, vazio inicial, vazio após filtro, erro recuperável, bloqueio por plano, somente leitura e sucesso com próxima ação. Cada estado deve explicar o que aconteceu, o que a pessoa pode fazer agora e qual ação é primária.

### D-07 - A linguagem visual usa alguns sinais de template ou de interface genérica

**Prioridade: P2, impacto de acabamento.**

Foram encontrados emojis visíveis em mensagens de erro, segurança, contagem regressiva e avaliação em [estado-conteudo.tsx:40](/home/anthoni/Coding/AgendaJÁ/src/componentes/estado-conteudo.tsx:40), [page.tsx:284](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:284) e [painel-reserva-cliente.tsx:95](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/painel-reserva-cliente.tsx:95). Há também estrelas em texto dentro do select de avaliação em [painel-reserva-cliente.tsx:390](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/painel-reserva-cliente.tsx:390). A home usa um bullet isolado como separador em [page.tsx:293](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:293), e o formulário expõe travessões longos em opções de select em [formulario-perfil.tsx:71](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:71).

O problema não é emoji existir em absoluto. É a mistura entre uma interface tipográfica sóbria e símbolos decorativos que aparecem como atalhos para hierarquia, segurança ou emoção.

**Direção recomendada**

Fazer uma revisão de conteúdo visual com sentence case como padrão, títulos em caixa alta somente para labels muito curtos, ícones da mesma família para significado funcional e linguagem sem ornamentos quando o conteúdo já é claro.

## Auditoria por superfície

### 1. Landing page

#### Pontos fortes

- O hero tem uma promessa curta e um produto real ao lado em [page.tsx:59](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:59).
- A relação entre agenda, pagamento, serviços e plano é compreensível.
- Existem versões claras e escuras dos prints.
- A navegação tem pontos de entrada claros para como funciona, preço e diretório.
- O movimento de entrada é discreto e não depende de JavaScript para tornar o conteúdo visível.

#### Problemas encontrados

**L-01 - Repetição excessiva da mesma moldura de produto.**
Dashboard, agenda, pagamento, serviços e plano passam pelo mesmo componente MolduraProduto em [moldura-produto.tsx:15](/home/anthoni/Coding/AgendaJÁ/src/componentes/landing/moldura-produto.tsx:15). A moldura combina halo, borda, ring, shadow-xl, chrome de navegador e rotação opcional em [moldura-produto.tsx:30](/home/anthoni/Coding/AgendaJÁ/src/componentes/landing/moldura-produto.tsx:30). O resultado é limpo, mas todos os momentos recebem a mesma ênfase. A página passa a parecer uma sequência de screenshots em um template, não uma narrativa de produto.

**L-02 - A narrativa é mais catálogo de recursos do que demonstração de transformação.**
“Veja o dia antes de começar”, “Do Pix à confirmação” e “Seus serviços ficam prontos para vender” são bons títulos, mas a composição repete uma estrutura de título, parágrafo e imagem em [page.tsx:113](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:113), [page.tsx:131](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:131) e [page.tsx:162](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:162). Falta uma cena visual ou textual que mostre o momento decisivo do público: uma reserva recebida, um pagamento conferido ou um dia que deixou de depender de mensagens espalhadas.

**L-03 - O posicionamento continua amplo.**
“Profissionais autônomos” é correto, mas a home fala com vários segmentos ao mesmo tempo e não mostra por que a agendaJá é especialmente adequada para quem cobra diretamente via Pix, trabalha com aprovação manual e precisa manter controle sobre a agenda. Esses elementos aparecem em [page.tsx:47](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:47), mas entram tarde como compromissos e não como assinatura principal.

**L-04 - A seção de preço concentra informação demais em um cartão estreito.**
O cartão reúne nome do plano, badge, preço, cobrança recorrente, seis benefícios, CTA, segurança, garantia e links legais em [page.tsx:219](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:219). A informação é transparente, mas a hierarquia é baixa: tudo parece igualmente importante. O selo “Sem Fidelidade”, a promessa de garantia e o texto de Stripe competem com a ação de assinatura.

**L-05 - O CTA final repete o hero sem acrescentar contexto.**
O mesmo “Criar meu perfil grátis” aparece no começo e no final em [page.tsx:74](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:74) e [page.tsx:366](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:366). Repetir a ação pode ser correto em uma página longa, mas o último bloco deveria responder à última objeção ou resumir uma decisão, não apenas duplicar o primeiro CTA.

**L-06 - A escala visual dos screenshots pode esconder o que está sendo vendido.**
Os prints têm proporção 16:10 e são exibidos dentro de uma área única em [moldura-produto.tsx:47](/home/anthoni/Coding/AgendaJÁ/src/componentes/landing/moldura-produto.tsx:47). Na composição mobile, a pessoa percorre grandes blocos de chrome e imagem antes de chegar ao próximo argumento. No desktop, o conteúdo operacional pode ficar pequeno em relação à moldura. Cada screenshot precisa justificar a sua escala pelo detalhe que o usuário deve perceber.

**L-07 - A validação visual atual não cobre o estado real do header nem o preço atual.**
Os snapshots ocultam links de login e cadastro em [qualidade-publica.spec.ts:125](/home/anthoni/Coding/AgendaJÁ/testes/e2e/qualidade-publica.spec.ts:125), e o histórico do snapshot é anterior à seção de preços atual. Isso não é um defeito visual do componente isoladamente, mas é uma lacuna de design QA: decisões de espaçamento, equilíbrio do header e comprimento da landing estão sendo tomadas com uma imagem incompleta.

#### Direção para a landing

- manter um hero com um screenshot real, mas transformar a principal imagem em uma assinatura da tarefa central, não apenas em uma janela de produto;
- reduzir a quantidade de molduras idênticas e dar a cada print um papel visual distinto;
- organizar o argumento em dor, prova do fluxo, controle do profissional, preço e decisão;
- tornar a proposta de Pix direto e confirmação manual mais visível, pois é uma diferença concreta do produto;
- tratar segurança, garantia e política como uma faixa de confiança compacta e hierarquizada;
- usar a mesma linguagem de CTA e de oferta em toda a página;
- regenerar snapshots com header deslogado visível e seção de preços presente.

### 2. Header e rodapé públicos

O header é estruturalmente simples e funciona bem no mobile. Links de navegação, alternância de tema e autenticação estão centralizados em [cabecalho-publico.tsx:20](/home/anthoni/Coding/AgendaJÁ/src/componentes/cabecalho-publico.tsx:20). Ainda assim:

- os links usam title case (“Como Funciona”, “Planos e Preços”, “Profissionais”), enquanto a landing usa sentence case; a mistura não quebra a navegação, mas evidencia falta de uma regra editorial;
- o header deslogado não é visto nos snapshots por causa do CSS de teste;
- a assinatura visual do logo destoa do fundo e dos controles por causa do gradiente e glow;
- o rodapé usa “A plataforma definitiva” em [rodape-publico.tsx:16](/home/anthoni/Coding/AgendaJÁ/src/componentes/rodape-publico.tsx:16), uma afirmação genérica que não prova valor e pode soar como copy de template;
- as colunas do rodapé são funcionais, mas a marca não ganha uma narrativa própria, uma frase de público ou um sinal de confiança além de Stripe em [rodape-publico.tsx:19](/home/anthoni/Coding/AgendaJÁ/src/componentes/rodape-publico.tsx:19);
- o e-mail pessoal exposto como único canal de atendimento pode reduzir a percepção de produto estabelecido. Isso é uma questão de confiança visual e institucional, não uma recomendação de esconder o contato.

### 3. Diretório de profissionais

#### Pontos fortes

- A página explica a tarefa e oferece filtros por categoria, nome e cidade.
- Filtros são refletidos na URL, o que preserva contexto e compartilhamento.
- O resultado informa quantidade total e possui vazio específico após filtro.
- O card inteiro é um link com foco visível em [diretorio-profissionais.tsx:67](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/diretorio-profissionais.tsx:67).

#### Problemas encontrados

**D-IR-01 - A ordem visual dos filtros não segue a intenção principal.**
A página promete busca por nome, cidade ou profissão em [profissionais/page.tsx:61](/home/anthoni/Coding/AgendaJÁ/src/app/profissionais/page.tsx:61), mas a primeira coluna é “Categoria ou profissão”, seguida por nome e cidade em [diretorio-profissionais.tsx:216](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/diretorio-profissionais.tsx:216). Isso não é incorreto, mas faz a filtragem parecer um catálogo por categoria antes de uma busca direta.

**D-IR-02 - O card não explicita a próxima ação.**
Ele apresenta nome, categoria, localização e avaliação em [diretorio-profissionais.tsx:86](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/diretorio-profissionais.tsx:86), mas não há uma affordance textual de “Ver perfil” ou “Agendar”. O link de card inteiro é elegante, porém pouco descobrível em touch e para usuários que não associam o card inteiro a navegação.

**D-IR-03 - O valor de cada profissional fica genérico.**
Sem foto, os cards viram iniciais, badge, cidade e nota. Não há serviço, disponibilidade próxima ou outra informação que ajude a decidir. Não se deve inventar dados que o contrato não fornece; se o DTO não tiver disponibilidade ou preço, o design precisa assumir explicitamente que o diretório é uma porta para o perfil, não tentar simular comparação completa.

**D-IR-04 - O skeleton não representa o card real.**
O carregamento usa blocos de 28 px de altura em [diretorio-profissionais.tsx:396](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/diretorio-profissionais.tsx:396), enquanto o card final contém avatar, duas linhas de identificação, localização e avaliação. Isso cria uma troca visual brusca e torna a espera mais abstrata do que precisa ser.

#### Direção para o diretório

- priorizar busca por nome/perfil ou cidade e deixar categoria como filtro secundário, caso isso reflita a tarefa real;
- dar uma affordance discreta e consistente para abrir perfil sem transformar todos os cards em botões pesados;
- melhorar a hierarquia entre nome, categoria e prova de confiança;
- alinhar skeleton ao formato real;
- usar o vazio para orientar uma próxima busca, não apenas informar que não há resultados.

### 4. Perfil público e agendamento online

#### Pontos fortes

- O layout separa identidade do profissional e fluxo de reserva em duas colunas em [p/[slug]/page.tsx:58](</home/anthoni/Coding/AgendaJÁ/src/app/p/[slug]/page.tsx:58>).
- A identidade fica sticky no desktop, uma decisão útil para um fluxo longo.
- O fluxo tem sequência real de três etapas em [fluxo-reserva.tsx:50](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/fluxo-reserva.tsx:50).
- Os serviços mostram preço, duração e regra de cobrança antes do horário ser escolhido em [fluxo-reserva.tsx:237](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/fluxo-reserva.tsx:237).

#### Problemas encontrados

**P-01 - Existem duas conversões primárias no mesmo perfil.**
O perfil apresenta um botão verde “Agendar pelo WhatsApp” em [perfil-publico.tsx:63](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/perfil-publico.tsx:63), enquanto o bloco ao lado se chama “Agendamento online” em [fluxo-reserva.tsx:187](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/fluxo-reserva.tsx:187). Os dois caminhos podem ser legítimos, mas a tela não declara qual é o caminho recomendado e em que situação usar o outro.

**Impacto:** indecisão, dispersão de conversão e duas linguagens visuais competindo: navy/bege do produto e verde de WhatsApp.

**Direção:** escolher um caminho padrão conforme a estratégia do produto. Se o fluxo online for principal, WhatsApp deve ser claramente uma alternativa de contato. Se WhatsApp for principal para certos perfis, o online precisa aparecer como alternativa equivalente, com explicação curta. Não deixar a decisão para a cor do botão.

**P-02 - O indicador de etapas pode ficar longo em mobile.**
Os rótulos “1. Escolher Serviços”, “2. Data e Horário” e “3. Seus Dados” ocupam uma grade de três colunas em [fluxo-reserva.tsx:192](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/fluxo-reserva.tsx:192). A sequência é real e deve ser mantida, mas o texto precisa continuar legível em 320 e 390 px.

**P-03 - A seleção de serviço é correta, mas visualmente pesada.**
Cada serviço é uma caixa com checkbox, nome, preço, descrição, duração e badge de Pix em [fluxo-reserva.tsx:237](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/fluxo-reserva.tsx:237). Com muitos serviços ou descrições longas, o primeiro passo vira uma lista de cartões empilhados antes de a pessoa chegar ao horário.

**P-04 - O rodapé de cada passo concentra estados concorrentes.**
No primeiro passo, a contagem selecionada e o botão “Escolher data e horário” ficam lado a lado em [fluxo-reserva.tsx:285](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/fluxo-reserva.tsx:285). O mesmo padrão reaparece no final, onde “Trocar horário” e “Finalizar Agendamento” dividem a linha em [fluxo-reserva.tsx:583](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/fluxo-reserva.tsx:583). Em telas estreitas, o botão primário precisa sempre manter espaço e leitura.

**P-05 - Falta uma hierarquia mais visível para a confiança do profissional.**
O perfil mostra categoria, nome, endereço, Instagram, biografia, WhatsApp e avaliações em [perfil-publico.tsx:26](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/perfil-publico.tsx:26), mas não há uma síntese forte que responda rapidamente “por que agendar aqui?”. Isso pode ser resolvido com dados que já existam no contrato, sem criar avaliações, disponibilidade ou prova social fictícias.

### 5. Página de status da reserva do cliente

#### Pontos fortes

- O estado da reserva tem título e descrição próprios por estado em [estado-reserva.tsx:27](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/estado-reserva.tsx:27).
- O Pix é explicado com a limitação correta de que a plataforma não consulta a conta bancária em [painel-reserva-cliente.tsx:619](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/painel-reserva-cliente.tsx:619).
- Existe uma ação direta para copiar instruções e avisar o profissional em [painel-reserva-cliente.tsx:554](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/painel-reserva-cliente.tsx:554).

#### Problemas encontrados

**R-01 - A página é uma pilha de cartões para uma decisão que deveria ser simples.**
Status, pagamento, opções e detalhes do atendimento são quatro superfícies independentes em [painel-reserva-cliente.tsx:522](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/painel-reserva-cliente.tsx:522). O cliente precisa entender a situação, descobrir a próxima ação e só depois consultar os detalhes, mas o layout dá peso parecido a todos os blocos.

**R-02 - Ações demais competem dentro de “Opções do agendamento”.**
WhatsApp, remarcação, cancelamento, avaliação e nova reserva podem aparecer juntos em [painel-reserva-cliente.tsx:625](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/painel-reserva-cliente.tsx:625). O design deveria destacar a ação correspondente ao estado atual e tratar as demais como secundárias, menu ou ações posteriores.

**R-03 - A paleta mistura estado, urgência, pagamento e canal.**
A borda da reserva, o countdown âmbar, o Pix verde e o WhatsApp verde aparecem na mesma jornada em [painel-reserva-cliente.tsx:542](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/painel-reserva-cliente.tsx:542) e [painel-reserva-cliente.tsx:595](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/painel-reserva-cliente.tsx:595). Há risco de o usuário não saber qual cor merece atenção primeiro.

**R-04 - Detalhes são apresentados como sistema, não como confirmação humana.**
Labels em caixa alta, listas com bullet, bloco monoespaçado e emoji de ampulheta aparecem em [painel-reserva-cliente.tsx:569](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/painel-reserva-cliente.tsx:569) e [painel-reserva-cliente.tsx:702](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/painel-reserva-cliente.tsx:702). Monoespaçado faz sentido para uma chave Pix, mas não para instruções inteiras de cobrança.

#### Direção para a página de status

- transformar a primeira seção em “status + próxima ação”;
- manter detalhes em uma camada secundária, sem competir com pagamento ou confirmação;
- mostrar uma única ação primária por estado;
- manter WhatsApp como canal identificável, sem deixá-lo parecer o estado de sucesso;
- reduzir labels em caixa alta e retirar símbolos decorativos que não adicionam informação.

### 6. Shell do painel e navegação

#### Pontos fortes

- A navegação de cinco destinos é curta, legível e consistente entre desktop e mobile.
- A barra inferior mobile reserva área para safe area e usa alvos de toque adequados em [navegacao-painel.tsx:65](/home/anthoni/Coding/AgendaJÁ/src/componentes/painel/navegacao-painel.tsx:65).
- A integração fica fora das cinco áreas principais, o que preserva o modelo mental essencial.

#### Problemas encontrados

**PA-01 - O cabeçalho de página é correto, mas excessivamente neutro.**
Todas as telas passam por um título, descrição e ação opcional em [cabecalho-pagina.tsx:3](/home/anthoni/Coding/AgendaJÁ/src/componentes/painel/cabecalho-pagina.tsx:3). Isso dá consistência, porém não ajuda a distinguir um espaço de operação urgente, um editor, um catálogo ou uma área financeira.

**PA-02 - Integrações opcionais ficam visualmente soltas.**
O link aparece separado por uma linha e é rotulado “Integrações opcionais” em [navegacao-painel.tsx:49](/home/anthoni/Coding/AgendaJÁ/src/componentes/painel/navegacao-painel.tsx:49). Isso é semanticamente bom, mas a tela precisa reforçar por que a pessoa deve entrar ali e qual é o risco, em vez de parecer apenas uma sexta área escondida.

**PA-03 - A autenticação rompe o shell.**
Entrar e cadastro renderizam apenas o componente Clerk centralizado sobre fundo muted em [entrar/page.tsx:5](</home/anthoni/Coding/AgendaJÁ/src/app/entrar/[[...entrar]]/page.tsx:5>) e [cadastro/page.tsx:5](</home/anthoni/Coding/AgendaJÁ/src/app/cadastro/[[...cadastro]]/page.tsx:5>). Não há Marca, explicação de proposta, retorno para a home ou customização visual explícita do componente. Mesmo que o Clerk funcione, a jornada mais sensível de conversão parece uma página externa.

**Direção:** criar uma composição de autenticação que herde logo, fundo, tema e linguagem do produto, mantendo o formulário de identidade do provedor. O cadastro deve explicar em uma frase o que a pessoa terá ao terminar e o login deve deixar claro como voltar ao site.

### 7. Dashboard profissional

#### Pontos fortes

- O dashboard começa por reservas pendentes, uma decisão correta para o domínio.
- A mensagem de abertura descreve a ação da semana em [painel/page.tsx:90](/home/anthoni/Coding/AgendaJÁ/src/app/painel/page.tsx:90).
- Métricas financeiras têm rótulo, descrição e valor, em vez de apenas números.
- A lista de próximos atendimentos é simples e clicável.

#### Problemas encontrados

**PAI-01 - A urgência e os indicadores competem no mesmo nível.**
Depois dos alerts e da lista de pendências, vêm três cards de métricas iguais em [painel/page.tsx:152](/home/anthoni/Coding/AgendaJÁ/src/app/painel/page.tsx:152). Os cards são legíveis, mas o usuário precisa distinguir “algo que exige decisão agora” de “informação de acompanhamento”.

**PAI-02 - Há fadiga de alertas vermelhos.**
Falha de assinatura, modo somente leitura, falha de pendências e falha de agenda usam Alert destrutivo em [painel/page.tsx:103](/home/anthoni/Coding/AgendaJÁ/src/app/painel/page.tsx:103) e [painel/page.tsx:129](/home/anthoni/Coding/AgendaJÁ/src/app/painel/page.tsx:129). Nem todo bloqueio operacional é um erro vermelho; alguns são estados de negócio que precisam de tom informativo e ação clara.

**PAI-03 - Copy centrada no sistema.**
“Reservas no intervalo consultado” em [painel/page.tsx:204](/home/anthoni/Coding/AgendaJÁ/src/app/painel/page.tsx:204) explica uma consulta interna, não o que o profissional precisa saber. “Próximos 7 dias” já é mais direto e aparece no vazio; essa linguagem humana deveria ser a padrão.

**PAI-04 - As linhas de atendimento não têm affordance adicional.**
O link funciona em [painel/page.tsx:215](/home/anthoni/Coding/AgendaJÁ/src/app/painel/page.tsx:215), mas o status é o único sinal visual de que a linha leva à agenda. Um indicador sutil de navegação ou um tratamento de linha mais claramente interativo ajudaria, especialmente em touch.

### 8. Agenda profissional

#### Pontos fortes

- Tabs separam reservas, grade de horários e bloqueios.
- O calendário reduz de sete colunas para grids menores em telas abaixo de xl em [agenda-profissional.tsx:436](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/agenda-profissional.tsx:436).
- Filtros de estado são opcionais e mostram contagem.
- As ações de reserva são derivadas do estado e respeitam modo somente leitura.

#### Problemas encontrados

**AG-01 - A mesma pendência aparece em duas composições diferentes.**
O dashboard tem “Reservas aguardando sua confirmação” em [reservas-pendentes.tsx:73](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/reservas-pendentes.tsx:73). A agenda cria uma segunda área com “Solicitações Pendentes de Confirmação” acima das tabs em [agenda-profissional.tsx:310](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/agenda-profissional.tsx:310). O contexto pode justificar a presença nos dois lugares, mas rótulo, cor, enquadramento e comportamento precisam parecer uma mesma tarefa, não duas categorias.

**AG-02 - O ponto pulsante é decorativo demais para a linguagem do produto.**
O indicador amber com animate-pulse em [agenda-profissional.tsx:314](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/agenda-profissional.tsx:314) chama atenção, mas a contagem e a ação já comunicam urgência. Além disso, a intenção de reduzir movimento é global, não uma decisão específica do componente. A urgência deveria vir de posição, título e quantidade.

**AG-03 - Sete colunas e nove estados formam uma tela muito densa.**
O calendário chega a sete colunas em [agenda-profissional.tsx:456](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/agenda-profissional.tsx:456), e o filtro expõe todos os estados em [agenda-profissional.tsx:408](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/agenda-profissional.tsx:408). Em uma semana com dados, cada cartão também recebe borda de estado, badge e ações. A tela pode continuar eficiente para profissionais, mas precisa de uma hierarquia que destaque hoje, próximos atendimentos e pendências antes de todos os estados possíveis.

**AG-04 - Cards operacionais têm tratamento diferente dentro do mesmo calendário.**
O cartão compacto não tem a mesma borda arredondada do cartão expandido em [cartao-reserva.tsx:73](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/cartao-reserva.tsx:73). Essa distinção pode existir, mas hoje parece consequência de espaço, não uma regra visual compreensível.

#### Direção para a agenda

- unificar a linguagem da pendência entre dashboard e agenda;
- trocar pulse por contagem, estado e ação;
- definir uma ordem visual: pendências, hoje, semana e filtros;
- reduzir a dependência de nove cores;
- validar com dados reais e viewport de 1280 px, não apenas com colunas vazias.

### 9. Serviços

#### Pontos fortes

- O preço é a informação mais forte do card.
- Duração, cobrança e local aparecem juntos.
- O toggle comunica que um serviço pode ser pausado sem apagar seus dados.
- O empty state já orienta o primeiro cadastro em [gerenciador-servicos.tsx:136](/home/anthoni/Coding/AgendaJÁ/src/modulos/servicos/componentes/gerenciador-servicos.tsx:136).

#### Problemas encontrados

**SV-01 - O card contém quatro decisões no mesmo peso.**
Nome/status, preço, duração, cobrança, local, editar e visibilidade ocupam a mesma superfície em [gerenciador-servicos.tsx:150](/home/anthoni/Coding/AgendaJÁ/src/modulos/servicos/componentes/gerenciador-servicos.tsx:150). Para poucos serviços funciona; para um catálogo maior, a leitura vira uma comparação de detalhes, não uma gestão rápida.

**SV-02 - “Visível no site” é menos preciso do que a ação real.**
O label do switch é “Visível no site” ou “Oculto” em [gerenciador-servicos.tsx:200](/home/anthoni/Coding/AgendaJÁ/src/modulos/servicos/componentes/gerenciador-servicos.tsx:200). O resultado da ação é aparecer para novos clientes na página de agendamentos, não simplesmente estar visível em algum site. A palavra atual pode causar dúvida sobre diretório, perfil ou catálogo.

**SV-03 - O modal pede uma tarefa longa sem preview.**
A criação usa um dialog com rolagem interna em [gerenciador-servicos.tsx:217](/home/anthoni/Coding/AgendaJÁ/src/modulos/servicos/componentes/gerenciador-servicos.tsx:217). Como preço, duração, local e cobrança determinam como o cliente verá e pagará pelo serviço, um resumo persistente ou organização por blocos ajudaria mais do que uma lista longa de campos.

**SV-04 - As opções de cobrança são numeradas sem serem uma sequência.**
As opções são “1. Pagamento presencial”, “2. Sinal” e “3. 100% antecipado” no componente de formulário do serviço. A numeração cria aparência de etapas e pode ser removida ou substituída por rótulos diretos.

### 10. Formulário de perfil profissional

#### Problemas encontrados

**PF-01 - É um onboarding monolítico.**
O formulário contém três grandes Cards: “1. Identidade e Apresentação”, “2. Contato, Localização e Pagamento” e “3. Regras da Agenda e Horários” em [formulario-perfil.tsx:363](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:363), [formulario-perfil.tsx:519](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:519) e [formulario-perfil.tsx:682](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:682). O usuário precisa atravessar identidade, contato, cobrança, fuso e regras de agenda antes de salvar em [formulario-perfil.tsx:858](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:858).

**Impacto:** alta carga cognitiva, medo de começar, perda de contexto e pouca sensação de progresso.

**PF-02 - A ordem visual não mostra o que é necessário para publicar.**
O aside de status fica separado e lista pendências em [formulario-perfil.tsx:871](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:871), mas a pessoa ainda precisa inferir quais campos desbloqueiam a próxima etapa. Badges de pendência sem ação contextual são um diagnóstico, não uma orientação.

**PF-03 - Há explicações corretas, porém longas e repetitivas.**
Cada campo usa ajuda, e as regras da agenda adicionam caixas didáticas e exemplos com emoji em [formulario-perfil.tsx:693](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:693) e [formulario-perfil.tsx:792](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:792). A intenção é acolher iniciantes, mas o volume compete com os próprios controles.

**PF-04 - Domínios diferentes estão misturados.**
Identidade pública, contato, endereço, instrução de Pix, fuso e política de agenda aparecem no mesmo percurso. Um profissional pode querer publicar o perfil antes de decidir regras avançadas de reserva.

**PF-05 - A linguagem editorial é irregular.**
Títulos numerados, caixa alta nos labels de status, travessões longos em selects e frases extensas aparecem no mesmo formulário. Os selects de fuso e janela de agenda são evidência direta em [formulario-perfil.tsx:68](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:68) e [formulario-perfil.tsx:106](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:106).

#### Direção para o perfil

- transformar as três áreas em progresso explícito ou seções que podem ser salvas separadamente;
- mostrar a próxima pendência com link ou foco no campo correspondente;
- separar publicação básica de regras avançadas da agenda;
- manter ajuda contextual curta e oferecer explicação longa apenas quando solicitada;
- testar a primeira sessão em mobile sem exigir uma longa rolagem para descobrir a ação de salvar.

### 11. Plano e assinatura

#### Pontos fortes

- A tela mostra estado atual, acesso ao plano e portal de cobrança.
- Benefícios são legíveis e o preço é centralizado em PLANO_MENSAL.
- O modo somente leitura é explicitado.

#### Problemas encontrados

**AS-01 - A tela mistura gestão de conta com venda.**
Status atual, bloqueio, benefícios, preço e botão de checkout aparecem juntos em [painel-assinatura.tsx:119](/home/anthoni/Coding/AgendaJÁ/src/modulos/assinaturas/componentes/painel-assinatura.tsx:119). Para uma assinatura ativa, a pessoa quer gerenciar cobrança; para uma pessoa inativa, quer recuperar acesso. O bloco comercial não precisa ter o mesmo destaque nos dois casos.

**AS-02 - A oferta é duplicada em relação à landing.**
A lista de sete benefícios em [painel-assinatura.tsx:83](/home/anthoni/Coding/AgendaJÁ/src/modulos/assinaturas/componentes/painel-assinatura.tsx:83) repete a proposta comercial apresentada na home, aumentando o risco de copy drift e a sensação de que o painel é uma segunda página de vendas.

**AS-03 - Estados de assinatura usam muitas cores e o CTA pode ficar extenso.**
Violeta para cancelamento agendado, rosa para inativo e outras famílias estão definidas em [painel-assinatura.tsx:58](/home/anthoni/Coding/AgendaJÁ/src/modulos/assinaturas/componentes/painel-assinatura.tsx:58). O CTA muda para frases longas no bloco de ações em [painel-assinatura.tsx:227](/home/anthoni/Coding/AgendaJÁ/src/modulos/assinaturas/componentes/painel-assinatura.tsx:227). Em larguras intermediárias, é necessário validar se a ação continua cabendo sem parecer uma linha de texto comprimida.

**AS-04 - O conflito de 7 e 14 dias reaparece na área mais sensível.**
A inconsistência comercial não fica apenas na landing; ela chega à tela de assinatura e pode ser vista no momento em que o usuário decide pagar.

#### Direção para o plano

- fazer o estado atual dominar a tela;
- mostrar uma única próxima ação conforme o estado;
- mover benefícios para uma seção de apoio ou resumo curto;
- separar “gerenciar cobrança” de “assinar plano” visualmente;
- resolver a oferta antes de qualquer refinamento de componente.

### 12. Integração com WhatsApp

#### Problemas encontrados

**IN-01 - Um risco de privacidade grave está apresentado como alert destrutivo genérico.**
O aviso sobre conectar número pessoal usa Alert variant destructive em [gerenciar-integracoes.tsx:177](/home/anthoni/Coding/AgendaJÁ/src/modulos/integracoes/componentes/gerenciar-integracoes.tsx:177). O conteúdo é importante, mas vermelho pode gerar pânico ou virar ruído de erro. É uma etapa de consentimento e decisão, não necessariamente uma falha.

**IN-02 - O fluxo operacional não está visualmente ordenado.**
Aviso, status, número, última verificação, bot, QR, aceite e ações convivem em um card em [gerenciar-integracoes.tsx:197](/home/anthoni/Coding/AgendaJÁ/src/modulos/integracoes/componentes/gerenciar-integracoes.tsx:197). A pessoa precisa descobrir a ordem de fazer as coisas. O QR code aparece apenas depois de várias informações e não ganha o papel de etapa principal quando está disponível em [gerenciar-integracoes.tsx:254](/home/anthoni/Coding/AgendaJÁ/src/modulos/integracoes/componentes/gerenciar-integracoes.tsx:254).

**IN-03 - Verde de WhatsApp é correto, mas está se tornando uma segunda marca.**
O ícone e ações usam emerald em [gerenciar-integracoes.tsx:200](/home/anthoni/Coding/AgendaJÁ/src/modulos/integracoes/componentes/gerenciar-integracoes.tsx:200), assim como vários botões de WhatsApp e Pix em outras rotas. A cor deve informar o canal, não substituir o sistema visual do produto.

**IN-04 - O estado de conexão pode ser mais legível que um badge neutro.**
Os rótulos existem em [gerenciar-integracoes.tsx:38](/home/anthoni/Coding/AgendaJÁ/src/modulos/integracoes/componentes/gerenciar-integracoes.tsx:38), mas a diferenciação visual entre desconectado, aguardando QR, conectado e erro é baixa. Esse é um lugar em que ícone, texto de estado e próxima ação devem aparecer juntos.

#### Direção para integrações

- apresentar o aviso como uma decisão informada, com tom de atenção e não de erro;
- organizar a conexão em uma sequência curta: consentir, gerar QR, escanear, verificar;
- tornar QR e instrução principal o foco quando o QR está ativo;
- deixar bot, verificação e desconexão como ações posteriores;
- manter verde restrito ao contexto real do WhatsApp.

### 13. Legais, contato e páginas de suporte

#### Pontos fortes

- Páginas legais têm largura de leitura controlada, espaçamento e hierarquia de títulos.
- Contato oferece e-mail, horário e explicação institucional.
- O rodapé está presente nas páginas públicas principais.

#### Problemas encontrados

**LE-01 - O contato repete a conversão em vez de resolver a dúvida seguinte.**
Depois de dois cards e uma explicação institucional, a página oferece “Começar a Usar Gratuitamente” e “Ver Detalhes do Plano” em [contato/page.tsx:97](/home/anthoni/Coding/AgendaJÁ/src/app/contato/page.tsx:97). O segundo é coerente; o primeiro repete a intenção de cadastro sem responder a uma objeção de suporte.

**LE-02 - Caixa alta e capitalização variam nas superfícies institucionais.**
“Suporte por E-mail”, “Horário de Atendimento” e “Fale Conosco” em [contato/page.tsx:32](/home/anthoni/Coding/AgendaJÁ/src/app/contato/page.tsx:32) usam title case, enquanto a landing usa frases em sentence case. Não é uma falha isolada, mas reforça a necessidade de uma regra editorial.

**LE-03 - Páginas de erro públicas não fecham a experiência.**
A rota de erro pública mostra header e conteúdo, mas não rodapé em [erro-rota-publica.tsx:20](/home/anthoni/Coding/AgendaJÁ/src/componentes/erro-rota-publica.tsx:20). Uma falha de página não deveria parecer uma rota sem acabamento.

**LE-04 - Legal é legível, mas poderia oferecer orientação de navegação.**
Textos longos de termos, privacidade e reembolso funcionam como documento, porém sem resumo inicial ou navegação de seção. Isso não precisa virar um componente complexo; um índice curto ou resumo de pontos principais ajudaria quem precisa consultar uma regra específica.

### 14. SEO e presença pública como extensão do design

Não é uma auditoria completa de SEO, mas a experiência pública também depende de como o produto se apresenta fora da navegação:

- home tem título e descrição próprios em [page.tsx:20](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:20);
- diretório tem título e descrição em [profissionais/page.tsx:12](/home/anthoni/Coding/AgendaJÁ/src/app/profissionais/page.tsx:12);
- perfil público dinâmico retorna apenas o nome como title em [p/[slug]/page.tsx:18](</home/anthoni/Coding/AgendaJÁ/src/app/p/[slug]/page.tsx:18>);
- não há, nos arquivos examinados, uma composição visual/documental explícita de compartilhamento social para o perfil público.

O perfil é uma superfície de aquisição e compartilhamento. Se o contrato já tiver biografia, categoria ou cidade, esses dados deveriam orientar título, descrição e preview sem inventar copy. Se não houver, isso deve ser tratado como uma decisão de conteúdo, não como ornamento.

## Matriz de prioridade

| Prioridade | Tema | Por que vem agora | Evidência |
| --- | --- | --- | --- |
| P0 | Unificar teste, garantia, preço e linguagem da oferta | Afeta confiança e checkout. | [page.tsx:276](/home/anthoni/Coding/AgendaJÁ/src/app/page.tsx:276), [assinatura/page.tsx:49](/home/anthoni/Coding/AgendaJÁ/src/app/painel/assinatura/page.tsx:49) |
| P0 | Dar identidade de marca à autenticação | O usuário entra por uma experiência visualmente desconectada. | [entrar/page.tsx:7](</home/anthoni/Coding/AgendaJÁ/src/app/entrar/[[...entrar]]/page.tsx:7>) |
| P1 | Travar logo, cores semânticas e dark mode | A marca e os estados competem em todas as rotas. | [logo-simbolo.tsx:34](/home/anthoni/Coding/AgendaJÁ/src/componentes/logo-simbolo.tsx:34), [estado-reserva.tsx:27](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/estado-reserva.tsx:27) |
| P1 | Reduzir repetição da landing | A primeira impressão parece um showcase genérico, apesar de usar produto real. | [moldura-produto.tsx:30](/home/anthoni/Coding/AgendaJÁ/src/componentes/landing/moldura-produto.tsx:30) |
| P1 | Escolher hierarquia entre online e WhatsApp | O perfil público tem duas ações de conversão. | [perfil-publico.tsx:63](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/perfil-publico.tsx:63), [fluxo-reserva.tsx:187](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/fluxo-reserva.tsx:187) |
| P1 | Unificar pendências no dashboard e agenda | A mesma tarefa aparece com dois nomes e tratamentos. | [reservas-pendentes.tsx:73](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/reservas-pendentes.tsx:73), [agenda-profissional.tsx:314](/home/anthoni/Coding/AgendaJÁ/src/modulos/agenda/componentes/agenda-profissional.tsx:314) |
| P1 | Reorganizar o formulário de perfil | É o maior ponto de carga cognitiva do onboarding. | [formulario-perfil.tsx:363](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:363) |
| P1 | Diferenciar estado de negócio de erro | Vermelho e alert genérico aparecem demais. | [estado-conteudo.tsx:34](/home/anthoni/Coding/AgendaJÁ/src/componentes/estado-conteudo.tsx:34), [painel/page.tsx:103](/home/anthoni/Coding/AgendaJÁ/src/app/painel/page.tsx:103) |
| P2 | Harmonizar raios, sombras e labels | Melhora a sensação de sistema acabado. | [card.tsx:5](/home/anthoni/Coding/AgendaJÁ/src/componentes/ui/card.tsx:5), [button.tsx:7](/home/anthoni/Coding/AgendaJÁ/src/componentes/ui/button.tsx:7) |
| P2 | Fazer sweep de copy, emojis e capitalização | Retira ruído visual e sinais de template. | [estado-conteudo.tsx:40](/home/anthoni/Coding/AgendaJÁ/src/componentes/estado-conteudo.tsx:40), [formulario-perfil.tsx:792](/home/anthoni/Coding/AgendaJÁ/src/modulos/perfis/componentes/formulario-perfil.tsx:792) |
| P2 | Atualizar skeletons e cobertura de snapshots | Evita validar uma versão incompleta da experiência. | [qualidade-publica.spec.ts:123](/home/anthoni/Coding/AgendaJÁ/testes/e2e/qualidade-publica.spec.ts:123), [loading.tsx:5](/home/anthoni/Coding/AgendaJÁ/src/app/painel/loading.tsx:5) |

## Direção visual recomendada

### Sistema de identidade

- manter Archivo nos títulos e Source Sans 3 no corpo;
- manter navy/branco no claro e preto/bege no escuro;
- escolher uma única expressão do símbolo e remover a sensação de neon global;
- fazer o logo, botões, bordas e prints parecerem parte do mesmo produto;
- usar uma cor primária de marca e uma paleta semântica curta para estados;
- manter verde apenas para WhatsApp ou uma confirmação claramente positiva;
- reservar gradiente para uma situação de marca comprovada, não como decoração em cada superfície.

### Forma e superfície

- definir um raio para controles, um para cards e um para destaque;
- usar sombra apenas quando houver relação de elevação, não em todo cartão;
- preferir borda e espaço para agrupar o painel operacional;
- reduzir nesting de Card dentro de Card;
- evitar criar uma nova moldura ou badge para cada necessidade local.

### Marketing

- hero com uma promessa de dor e controle, não apenas organização;
- um screenshot principal com detalhe suficiente;
- dois ou três momentos de produto escolhidos por importância, cada um com composição distinta;
- prova baseada em capacidades verdadeiras do sistema;
- preço com uma decisão principal e confiança em segundo nível;
- CTA consistente e sem trocar o nome da ação a cada seção.

### Perfil e reserva

- identidade do profissional primeiro, escolha do caminho depois;
- uma ação de agendamento claramente primária;
- WhatsApp como alternativa contextual quando disponível;
- passos curtos e legíveis em mobile;
- uma próxima ação por estado de reserva;
- detalhes financeiros com hierarquia e linguagem de confirmação, não de log técnico.

### Painel

- pendência urgente no topo;
- ação de hoje ou próximo atendimento como segunda camada;
- métricas como apoio, sem três cards disputando a mesma atenção;
- agenda densa, porém com filtros secundários e estados cromáticos reduzidos;
- estados de negócio calmos e erros realmente destrutivos;
- formulário de perfil orientado por progresso e publicação incremental.

## O que não recomendo adicionar

- mais gradientes para tentar compensar falta de posicionamento;
- glassmorphism em cards operacionais;
- mais badges, pills ou chips para cada informação;
- animações de pulse, parallax ou contadores decorativos;
- fotos de banco ou mockups inventados quando já existem prints reais;
- novos tons de status sem antes reduzir os atuais;
- uma segunda navegação no painel;
- CTAs diferentes para a mesma ação;
- números em opções que não são etapas;
- slogans genéricos como substituto de prova de produto.

## Critérios de aceitação para uma futura revisão visual

### Identidade

- logo em claro e escuro pertence visualmente à mesma marca;
- cada cor tem uma função documentada;
- nenhuma tela precisa de uma nova cor para comunicar um estado já existente;
- raios e sombras seguem uma matriz comum.

### Conteúdo e conversão

- há uma única definição compreensível de teste, garantia, preço e cancelamento;
- a mesma intenção de cadastro usa o mesmo CTA;
- a capitalização é consistente;
- não há emoji decorativo em estados, segurança ou alertas sem uma decisão explícita;
- a landing deixa claro o público e a diferença de controle sobre Pix e confirmação.

### Responsividade

- header deslogado e logado são avaliados em 320, 390, 768, 1024 e 1440 px;
- nenhum CTA primário fica espremido ou perde rótulo;
- passos de reserva continuam legíveis em mobile;
- a agenda é verificada com serviços, nomes e reservas longos;
- o formulário de perfil tem ação de salvar e progresso compreensíveis sem desktop;
- a página de status mantém uma única ação principal por estado.

### Estados

- loading aproxima a estrutura final;
- vazio inicial e vazio filtrado têm orientações diferentes;
- erro recuperável, bloqueio de plano e somente leitura não usam automaticamente o mesmo vermelho;
- sucesso informa a próxima ação;
- movimento decorativo respeita reduced motion e não é necessário para entender urgência.

### Validação

- regenerar os quatro snapshots da landing com o código atual e sem esconder os links de autenticação;
- adicionar screenshots de perfil público, fluxo de reserva e status com dados representativos;
- validar painel autenticado com Clerk storageState e banco isolado;
- revisar as telas em claro e escuro com dados longos, estados de erro e modo somente leitura;
- separar validação visual local de gates externos de produção, como Clerk real, WhatsApp, Stripe, CSP e navegador Safari.

## Conclusão

O agendaJá não precisa de uma reinvenção estética. Precisa de disciplina visual: uma marca que não mude de personalidade entre temas, uma semântica de cores menor, uma hierarquia de ação mais explícita e uma narrativa pública menos repetitiva.

Se apenas os itens P0 forem resolvidos, a percepção de confiança já melhora bastante. Se os itens P1 também forem tratados, o produto deixa de parecer um conjunto de telas funcionais e passa a comunicar um sistema de trabalho coerente para profissionais autônomos. Os itens P2 são acabamento importante, mas não devem consumir energia antes da oferta, autenticação, marca e hierarquia de fluxo.
