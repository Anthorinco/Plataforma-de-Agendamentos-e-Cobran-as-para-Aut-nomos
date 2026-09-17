# Plano de redesign do agendaJá

**Status:** guia de implementação visual e de UX. **Escopo:** site público, perfil e reserva, decisões em diálogos e painel profissional. **Regra principal:** conservar o que já resolve a tarefa com clareza; alterar apenas hierarquia, apresentação e pontos de atrito comprovados no código atual.

## 1. Visão geral e direção de arte

### Leitura do produto

O agendaJá atende profissionais autônomos que vendem tempo e serviços com hora marcada. A promessa verificável é simples: o cliente escolhe um horário; o profissional define serviço, preço e cobrança, recebe o Pix diretamente e decide quando confirmar a reserva. O redesign deve fazer essa sequência ser entendida antes do cadastro e reconhecida dentro do produto. A pessoa que reserva precisa saber, antes de enviar o pedido, o valor total, eventual sinal, o restante, o horário no fuso do profissional e que a confirmação depende dele.

**Conceito:** uma agenda que transmite controle calmo. Preserve a identidade aprovada: azul marinho e branco no tema claro; preto quente e bege no escuro; títulos em Archivo e texto em Source Sans 3. Use tipografia, alinhamento e espaço para guiar o olhar. Não use neon, gradientes coloridos, vidro decorativo, depoimentos fictícios, números de clientes sem fonte nem interface simulada.

**Moodboard textual:** papel claro com tinta azul profunda; no escuro, carvão quente e areia legível. Uma única linha firme marca a ação principal. Fotografias e ilustrações não são necessárias para explicar o produto: os registros reais do painel, da agenda, dos serviços e do pagamento são a prova visual. Prefira recortes legíveis de telas reais e uma legenda que diga o que a pessoa está vendo. Use cor semântica apenas para decisões e estados; deixe a navegação e os contêineres recuarem.

### Objetivos de UX e conversão

1. Faça a primeira dobra responder, nesta ordem: para quem é, o que muda na rotina e qual é o próximo passo. Mantenha **“Criar meu perfil grátis”** como ação principal e **“Ver como funciona”** como leitura secundária.
2. Mantenha a reserva pública em três etapas na página: **Serviços → Data e horário → Seus dados**. Não a transforme em modal: o perfil, o preço e as condições precisam permanecer consultáveis.
3. Coloque cada decisão operacional perto do contexto que a justifica: pendências antes de métricas no painel; identificação da reserva antes de confirmar ou recusar; próxima ação antes de detalhes na página de status.
4. Preserve a verdade comercial: 14 dias de teste contados do primeiro salvamento do perfil; reembolso de até 7 dias após a contratação inicial, segundo a política atual. Mostre mensal/anual conforme a configuração existente e busque valores na fonte única do produto. Não prometa confirmação automática do Pix.
5. Avalie o resultado pela passagem **home → cadastro → perfil salvo** e **perfil público → início da reserva → solicitação enviada**, separando dispositivo e tema. Registre uma linha de base antes de comparar conversão; não trate uma mudança visual como ganho comprovado sem dados. Para uso interno, observe tempo até resolver pendências e erros por etapa. Se esses eventos ainda não forem medidos, registre a lacuna como tarefa de instrumentação posterior, fora deste redesign.

### Referências e tradução para o agendaJá

| Referência consultada | Decisão aplicável | Limite |
| --- | --- | --- |
| [Cal.com, reserva integrada à página](https://cal.com/embed) | Dar continuidade entre o perfil do profissional e a escolha do horário. | Usar a ideia de continuidade; manter as regras e etapas próprias do agendaJá. |
| [Linear, revisão da interface em 2026](https://linear.app/now/behind-the-latest-design-refresh) | Recuar navegação e divisórias para que conteúdo e decisão dominem a tela. | Não copiar estética, densidade ou comandos de um produto de gestão de projetos. |
| [Stripe, apresentação de preços](https://stripe.com/pricing) | Explicitar cobrança, condições e escolha com linguagem escaneável. | Preços, política e meios de pagamento do agendaJá vêm apenas do próprio produto. |
| [Figma, exemplos de composição de dashboards](https://www.figma.com/resource-library/ai-website-examples/) e [estudo visual de agendamentos no Dribbble](https://dribbble.com/shots/25564772-Appointment-Booking-Website-UI-Design-Dashboard) | Explorar ritmo entre resumo, agenda e detalhes antes de fixar a composição. | São referências visuais, não evidência de usabilidade nem autorização para inventar dados. |

**Base inspecionada:** `src/app/page.tsx`, `src/app/globals.css`, `src/app/p/[slug]/page.tsx`, `src/modulos/agenda/componentes/fluxo-reserva.tsx`, `dialog-acao-reserva.tsx`, `src/app/painel/page.tsx`, `agenda-profissional.tsx`, `reservas-pendentes.tsx`, `src/componentes/painel/navegacao-painel.tsx`, `src/modulos/assinaturas/plano.ts`, além de `Planejamento/Auditoria-Design-SaaS-2026-09-09.md` e `Planejamento/Revamp-Design-2026-09-09.md`. A auditoria antiga antecede correções já entregues: use o código atual para decidir o que ainda falta. Os arquivos de `public/prints` ajudam a compor a landing, mas não provam o estado presente de todas as telas internas. Há um descompasso confirmado: `dashboard-claro-v2.webp` mostra métricas antes dos próximos atendimentos, enquanto a página atual põe os próximos atendimentos antes do resumo financeiro. Renove esse par de imagens antes de fixar a composição do hero.

**Estado da prévia do painel (Review 5):** As imagens `dashboard-claro-v3.webp` e `dashboard-escuro-v3.webp` foram geradas por HTML separado em `scripts/gerar-prints-dashboard.mjs`. Ilustram a ordem de pendências, atendimentos e resumo financeiro, mas não são capturas de `/painel` e não provam fidelidade integral aos componentes atuais. A home identifica os dados como fictícios. As versões `v2` permanecem preservadas; a captura autenticada em claro e escuro continua pendente.

## 2. Design system e tokens

**Aplicação:** consolide os papéis abaixo nos tokens semânticos que o projeto já usa. Os hexadecimais são alvos para o refinamento visual, mantendo a identidade atual; não crie uma segunda camada de cores exclusiva da landing. Confira contraste após a implementação, pois o tema hoje está expresso em OKLCH.

| Papel | Tema claro | Tema escuro | Uso |
| --- | --- | --- | --- |
| Fundo | `#F8FAFC` | `#171614` | Página e áreas extensas. |
| Superfície | `#FFFFFF` | `#211F1B` | Cartões, formulários e painel. |
| Superfície secundária | `#F0F4F8` | `#2A2823` | Seções de apoio e linhas ativas. |
| Texto principal | `#142B45` | `#F2E8D7` | Títulos, valores e conteúdo. |
| Texto secundário | `#53677D` | `#B8AC9B` | Explicações, datas e metadados. |
| Ação principal | `#183D66` | `#E7D2AB` | Um CTA dominante por contexto. |
| Texto sobre ação | `#FFFFFF` | `#1D1A16` | Rótulo do botão principal. |
| Borda | `#D7E0E8` | `#49443B` | Agrupamentos e separadores discretos. |
| Foco visível | `#2D619B` | `#E7D2AB` | Anel de foco de teclado. |
| Atenção | `#8B4B12` | `#F0C078` | Pendência que exige decisão. |
| Fundo de atenção | `#FFF3E8` | `#3B2D20` | Destaque contido da pendência. |
| Sucesso | `#1B6B54` | `#83C9A8` | Resultado confirmado. |
| Fundo de sucesso | `#E7F4EE` | `#20352D` | Mensagens de confirmação. |
| Erro ou ação destrutiva | `#A52D32` | `#F09A95` | Falha real, recusa e exclusão. |
| Fundo de erro | `#FDEDEE` | `#402526` | Recuperação e aviso crítico. |

**Regra de cor:** toda situação deve ter texto explícito além da cor. Uma reserva pode ter muitos estados de domínio; apresente rótulo e próxima ação, e agrupe visualmente em neutro, atenção, sucesso e erro. Não atribua uma cor exclusiva a cada estado, canal ou forma de pagamento. O WhatsApp mantém sua identificação por nome e ícone, sem disputar com o CTA principal do fluxo online.

| Elemento | Especificação |
| --- | --- |
| Títulos | Archivo, pesos 600 e 700. Hero: 38 px a 320 px, 48 px a partir de 390 px e 60 px no desktop, entrelinha de 1,08; título de página: 28–32 px; seção: 22–28 px. Evite caixa alta ornamental. |
| Interface e leitura | Source Sans 3. Corpo: 16 px e entrelinha de 1,5; controles e labels: 14–16 px; metadados: 13–14 px. Valores monetários usam algarismos alinhados e nunca perdem o contexto do período. |
| Espaçamento | Base de 4 px; escala de 4, 8, 12, 16, 24, 32, 48, 64 e 96 px. Controles: 8–12 px internos; cartões: 16–24 px; seções do painel: 24–32 px; seções públicas: 48 px no celular e 80 px no desktop. |
| Raios | 6 px em elementos pequenos, 8 px em controles, 10 px em agrupamentos, 14 px em destaques e modais. Mantenha a convenção de raios já iniciada no projeto. Não use formato de pílula em todas as peças. |
| Sombras | Cartões comuns: nenhuma; use borda e fundo. Popover: elevação vertical de 8 px, difusão de 24 px e azul escuro a 12% no claro; diálogo: elevação vertical de 16 px, difusão de 48 px e preto a 24%. No escuro, aumente apenas a profundidade do diálogo, preservando borda visível. |
| Largura | Conteúdo público e painel até 1.280 px; texto corrido até 640 px; diálogos de decisão até 480 px. Respeite o espaço da navegação lateral no desktop e a área segura da barra inferior móvel. |
| Alvos e movimento | Alvos de toque de pelo menos 44 × 44 px; foco sempre visível. Transições de estado entre 150 e 220 ms, sem pulso decorativo. Preserve a preferência por movimento reduzido e a visibilidade do conteúdo sem animação. |

**Estados obrigatórios de cada peça alterada:** normal, foco, desabilitado ou somente leitura, carregando, vazio, erro recuperável e sucesso quando fizer sentido. Mensagem de erro deve dizer o que falhou e qual ação ainda é possível. Nunca traduza uma falha de consulta em lista vazia.

## 3. Auditoria de componentes: preservar e reformular

| Superfície | Decisão | Instrução objetiva |
| --- | --- | --- |
| Marca, temas e fontes | **Manter intactos na identidade.** | Conservar versões de logo já aprovadas, alternância claro/escuro, Archivo e Source Sans 3. Ajustar apenas aplicação dos tokens; não gerar nova marca. |
| Navegação do painel | **Manter intacta na arquitetura.** | Preservar Início, Agenda, Serviços, Perfil e Plano, a barra inferior móvel e Integrações como destino secundário. Refinar só contraste, espaçamento e estado ativo se a revisão visual pedir. |
| Home: promessa, CTA e prova | **Manter conteúdo essencial; refinar composição.** | Conservar a frase de controle da agenda, “Criar meu perfil grátis”, prova com telas reais, explicação em três passos e condições comerciais. Reduzir repetição de molduras idênticas e reforçar a leitura dos prints. |
| Perfil público | **Manter o modelo de duas colunas e prioridade online.** | Conservar identidade do profissional fixa no desktop, endereço, avaliações reais e WhatsApp secundário. Aumentar legibilidade do preço e da regra de pagamento dentro da área de reserva; não criar provas sociais artificiais. |
| Fluxo público de reserva | **Manter intactas etapas e regras.** | Preservar seleção de múltiplos serviços compatíveis, horário em tempo real, resumo de valor/sinal/restante, validações e saída para a página de status. Refinar somente densidade, rótulos e continuidade visual entre etapas. |
| Diálogo de ação da reserva | **Manter ação e validações; reformular resumo visual.** | Reutilizar o diálogo e as ações existentes. Mostrar cliente, serviço, data e horário antes da decisão. Motivo de recusa permanece obrigatório; confirmação de recebimento continua explícita e sem automação presumida. |
| Página de status do cliente | **Manter verdade operacional; refinar hierarquia.** | Deixar estado e próxima ação no topo. Manter instrução Pix, opção de avisar o profissional e pedidos de alteração apenas quando o estado permitir. Detalhes e ações secundárias recuam. |
| Dashboard profissional | **Manter pendências no topo.** | Conservar decisão direta de confirmar/recusar e próximos atendimentos. Dar às métricas financeiras uma superfície discreta, abaixo das tarefas; diferenciar “recebido informado” de dinheiro verificado pela plataforma. |
| Agenda profissional | **Manter abas, grade e bloqueios.** | Preservar filtros e ações por estado. Usar a mesma linguagem das pendências do dashboard; compactar cabeçalhos e cartões para semanas cheias sem esconder nome, hora ou estado. |
| Perfil, serviços, plano e integrações | **Manter estruturas atuais.** | Preservar seções recolhíveis com dados montados, salvamento integral do perfil, cobrança configurada, portal de assinatura e controles de consentimento/WhatsApp. Aplicar apenas tokens e padrões de estados quando houver desvio concreto. |

**Fronteira técnica:** não reescreva contratos, regras de reserva, ações de domínio, cobrança, autorização, datas ou integrações para conseguir o novo visual. Reutilize os componentes de interface já presentes. Se um ajuste exigir comportamento novo, registre a dependência em uma tarefa separada antes de implementá-lo.

## 4. Mapeamento de telas

### 4.1 Home e entrada no produto

1. **Cabeçalho:** mantenha marca, âncoras, acesso e cadastro. No celular, garanta que o caminho para cadastro continue evidente sem duplicar o CTA em cada bloco.
2. **Primeira dobra:** mantenha o título e a explicação atual sobre escolha de horário, Pix direto e aprovação pelo profissional. Faça o texto ocupar cerca de 40% do espaço útil no desktop e o registro real do dashboard, 60%; no celular, texto e ação vêm antes da imagem. Mostre a nota do teste junto ao CTA, sem confundi-la com o prazo de reembolso.
3. **Prova do produto:** use uma nova captura real do painel como visão inicial, com a ordem atual de pendências, próximos atendimentos e resumo financeiro. Na jornada, mostre um recorte legível da agenda; nos blocos de serviço e pagamento, exponha apenas o trecho que prova cada promessa. Varie a composição editorial desses blocos em vez de repetir uma moldura completa. Mantenha legendas factuais e os pares claro/escuro do mesmo estado do produto.
4. **Preço:** mostre primeiro a condição do teste; depois a opção de assinatura que a configuração ativa permite. No anual, diferencie preço cobrado, período de cobrança e equivalente mensal. Mantenha link para a política de reembolso junto da explicação, sem chamar o teste de garantia. Use os valores da fonte única, inclusive o plano legado quando aplicável.
5. **Entrada e cadastro:** preserve o shell de marca e o formulário do provedor. Continue explicando, em uma frase, o resultado de criar o perfil e ofereça retorno claro à home. Não invente campos ou atalhos de autenticação.

**Aceite visual:** em 390 px e em desktop, o título, o CTA, a condição de teste e o primeiro registro do produto são reconhecíveis sem leitura de toda a página. Nenhuma captura desatualizada deve mostrar preço, estado ou rótulo que contradiga o produto atual.

### 4.2 Diretório, perfil público e reserva

1. **Diretório `/profissionais`:** conserve busca, filtros na URL, contagem e cartão clicável. Só refine espaçamento e indicação de “Ver perfil” se a lista real estiver difícil de percorrer; não refaça a ordem dos filtros sem evidência nova.
2. **Perfil `/p/[slug]`:** conserve a identidade do profissional à esquerda no desktop e o agendamento à direita. No celular, nome, categoria, local e ação “Agendar online” precedem os detalhes; avaliações reais e WhatsApp ficam disponíveis sem competir com a escolha de serviço.
3. **Serviços:** mantenha seleção múltipla e bloqueio de combinações incompatíveis. Em cada opção, apresente nome e preço como primeira linha, duração e regra de cobrança como segunda; descrição só quando existir. Mostre seleção por borda e marcação, além de cor.
4. **Data e horário:** preserve consulta real de disponibilidade, data selecionada e fuso do profissional. Dê mais destaque aos horários livres que ao contorno do calendário. Para dia sem vagas, explique a situação e ofereça escolha de outro dia. Preserve serviço e valor ao voltar.
5. **Dados e revisão:** antes do envio, deixe juntos serviço, data/hora, valor total, sinal antecipado e restante, quando houver. Mantenha campos de contato, erros por campo e o botão “Solicitar agendamento”. O texto final deve deixar claro que o pedido aguarda decisão; não diga “reserva confirmada” antes dessa decisão.
6. **Status `/reserva/[token]`:** mostre estado atual, responsável pela próxima ação e prazo ou condição apenas quando o domínio fornecer esse dado. Pix informado pelo cliente não equivale a pagamento conferido. Agrupe opções secundárias e preserve os diálogos de remarcação, cancelamento e avaliação nos estados permitidos.

**Aceite de fluxo:** uma pessoa deve conseguir revisar custo e condição de confirmação antes de enviar; ao voltar uma etapa, seleções válidas permanecem. A página de status usa o mesmo vocabulário da etapa final.

### 4.3 Diálogos de agendamento e decisão

O agendamento público permanece na página. Aqui, **diálogo** significa confirmação, recusa, alteração, cancelamento, avaliação ou outra decisão já existente no painel e na página de status.

1. **Topo do diálogo:** verbo específico no título; descrição curta do efeito. Logo abaixo, resumo compacto com cliente, serviço e data/hora no fuso do profissional. Em alteração, diferencie horário atual e solicitado.
2. **Campo condicionado:** mostre motivo obrigatório apenas onde a regra o exige. Mantenha o texto do motivo em caso de erro; posicione mensagem junto do campo e leve o foco a ele. Não introduza campos novos em ações que já têm contrato definido.
3. **Pagamento:** mantenha o checkbox de recebimento apenas na ação existente. Diga que a pessoa deve conferir a própria conta; o agendaJá não consulta o saldo bancário. Evite tom de sucesso antes da confirmação humana.
4. **Rodapé:** “Cancelar” como saída sem efeito e uma única ação final com verbo igual ao título. Em recusa ou falta, destaque o efeito com a cor destrutiva; confirmação usa a cor principal. Durante envio, impeça repetição, mantenha o diálogo aberto e comunique o estado.
5. **Tamanho e acessibilidade:** no celular, diálogo ocupa a largura útil com rolagem interna apenas quando necessária; ações continuam acessíveis. Preserve foco inicial, retorno do foco ao acionador e fechamento sem perda de dados enquanto há erro.

**Aceite de diálogo:** antes de uma decisão irreversível, a pessoa vê quem, quando e o que será alterado; recusa não prossegue sem motivo; modo somente leitura não oferece ação executável.

### 4.4 Painel de controle

1. **`/painel`:** mantenha saudação, link para perfil público e pendências antes de qualquer resumo financeiro. Pendência usa um cabeçalho único com contagem e linhas com cliente, serviço, data/hora, valor e ações diretas. Próximos atendimentos aparecem depois; métricas vêm por último. Se a consulta de pendências falhar, mostre erro, nunca contagem zero.
2. **`/painel/agenda`:** mantenha as três abas e a semana navegável. Deixe a faixa de datas e o controle de semana num mesmo grupo; filtros de estado são secundários. Em 1280 px, reduza bordas e preenchimento antes de truncar conteúdo. No celular, use o arranjo de colunas que o produto já prevê; não force sete dias estreitos. Pendências mantêm o mesmo texto e as mesmas ações do dashboard.
3. **`/painel/servicos`:** mantenha preço, duração, local, regra de cobrança e estado “Aceita reservas”. Separe os dados essenciais dos detalhes avançados; no diálogo de edição, deixe o salvamento alcançável e o erro junto do campo.
4. **`/painel/perfil`:** preserve seções recolhíveis e salvamento integral. Indique a etapa que contém cada pendência, mantenha campos preenchidos ao recolher e deixe a ação de salvar disponível durante a rolagem. Não transforme o formulário em etapas independentes que insinuem salvamento parcial.
5. **`/painel/assinatura` e `/painel/integracoes`:** preserve estado atual, próxima ação e condições reais do plano; só exiba opção anual se configurada. No WhatsApp, preserve consentimento, estado da conexão e controles existentes; conexão opcional não deve competir com reserva e agenda no menu principal.

**Aceite do painel:** o profissional encontra uma reserva pendente e consegue decidir sem procurar a semana correta; métricas nunca parecem mais urgentes que trabalho pendente. Os valores exibidos mantêm rótulos que distinguem recebido informado, pendente e previsto.

## 5. Checklist de implementação para o agente de código

Execute em ordem, em entregas pequenas. O trabalho de cada etapa deve permanecer visual e de UX, reaproveitando as regras e ações atuais.

### Preparação e verdade do produto

- [ ] Compare este plano com as rotas e componentes atuais antes de editar; registre apenas divergências reais. Preserve trabalho concorrente no repositório.
- [ ] Confira oferta mensal/anual ativa, texto do teste e política de reembolso na fonte do produto; não copie preços ou prazos de capturas.
- [ ] Recapture primeiro `dashboard-claro-v2.webp` e seu par escuro, pois a ordem visual das métricas não corresponde mais ao painel. Crie arquivos com nova versão e preserve os anteriores.
- [ ] Confira os demais prints usados na home e substitua somente os que divergirem da interface atual por capturas reais equivalentes em claro e escuro. Preserve os arquivos anteriores.

### Fundamentos visuais

- [ ] Ajuste os tokens semânticos existentes aos papéis da seção 2 em ambos os temas; valide contraste de texto, botão, foco e estados antes de espalhar mudanças pelas telas.
- [ ] Normalize tipografia, espaçamentos, raios e tratamento sem sombra dos cartões nos componentes compartilhados existentes. Mantenha sombra apenas em sobreposições.
- [ ] Confira alvos de 44 px, foco visível, movimento reduzido e conteúdo legível sem animação nos componentes alterados.

### Conversão pública

- [ ] Refine a primeira dobra da home mantendo promessa, CTA, nota do teste e print real; resolva a ordem no celular antes do desktop.
- [ ] Diferencie visualmente os blocos de agenda, serviços e pagamento com recortes reais, legendas objetivas e composição menos repetitiva.
- [ ] Revise preço e textos comerciais da home, cadastro e plano com a mesma terminologia e com condições completas de cobrança.
- [ ] Ajuste apenas a densidade do diretório e do perfil público onde houver perda de leitura; preserve filtros, duas colunas, avaliações reais e o WhatsApp secundário.
- [ ] Refine serviço, horário e revisão da reserva sem alterar transições, validações ou dados; mantenha seleções ao voltar e a mensagem de solicitação pendente de confirmação.
- [ ] Reorganize a página de status para mostrar estado e próxima ação antes de detalhes, preservando as ações permitidas por estado.

### Operação profissional

- [ ] Acrescente ao diálogo de ação o resumo da reserva e, em alterações, a comparação entre estado atual e pedido; mantenha motivo obrigatório, confirmação de recebimento e controles de envio existentes.
- [ ] Ajuste a hierarquia do dashboard: pendências, próximos atendimentos e resumo financeiro; preserve erro explícito de consulta.
- [ ] Harmonize a apresentação das pendências entre dashboard e agenda, sem duplicar regras de negócio ou esconder as ações diretas.
- [ ] Reduza ruído da agenda cheia mantendo abas, filtros, dia, hora, nome e estado legíveis em desktop e celular.
- [ ] Em Serviços, corrija apenas desalinhamentos de preço, duração, local e estado; mantenha o fluxo de edição.
- [ ] Em Perfil, corrija apenas desvios de tokens, foco e legibilidade das seções; mantenha campos montados e salvamento integral.
- [ ] Em Plano e Integrações, corrija apenas desvios de hierarquia ou estados; mantenha cobrança, portal, consentimento e conexão como estão.

### Revisão de entrega

- [ ] Faça até quatro inspeções visuais pontuais: home em 390 px claro, reserva em 390 px escuro, diálogo de decisão em 390 px claro e painel com pendências em 1440 px escuro. Use dados reais ou uma prévia claramente identificada; não use uma imagem antiga como prova de estado atual.
- [ ] Revise textos e estados das áreas tocadas: vazio, erro, carregamento, somente leitura, foco e ação concluída. Confirme que nenhum texto promete pagamento ou confirmação automática.
- [ ] Execute apenas o lint básico previsto no projeto e uma revisão do diff do documento/alterações. Registre limitações de autenticação e provedores sem bloquear o trabalho local nelas.

## 6. Reavaliação crítica deste plano

**Primeira passagem concluída antes da entrega:** confronto das recomendações com o revamp anterior, o código atual e os prints. A auditoria de 9 de setembro apontava problemas que já foram resolvidos: shell de autenticação, distinção entre teste e reembolso, prioridade do agendamento online, pendências acima das métricas, seções recolhíveis do perfil e identidade sem neon. Por isso, essas partes entram como preservação ou ajuste pontual, não como reconstrução. A comparação também revelou o print antigo do dashboard; a renovação desse par passou a preceder a composição da home.

**Verificação de genericidade:** cada mudança acima tem um lugar no produto, uma razão ligada à tarefa do usuário e uma condição de aceite. As referências de Figma e Dribbble servem para estudar composição; Cal.com, Linear e Stripe informam decisões específicas sem substituir a identidade e as regras do agendaJá. Não há pedido de recurso novo, prova social inventada, métrica fictícia ou novo fluxo de pagamento.

**Verificação de execução:** o agente seguinte deve conseguir avançar pela ordem do checklist sem escolher uma nova arquitetura de interface, sem trocar a marca, sem converter a reserva em modal e sem reinterpretar regras de preço, Pix ou confirmação. Se o código mudar entre este plano e a implementação, prevalecem os contratos e estados reais do produto; atualize apenas a instrução afetada antes de codificar.
