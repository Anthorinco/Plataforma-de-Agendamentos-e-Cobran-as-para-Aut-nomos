# Review de design 3 — agendaJá

**Data:** 17 de setembro de 2026. **Base:** interface atual em `http://localhost:3000`, código do diretório de trabalho, `plano-redesign.md` e `Review-design-2.md`. **Entrega:** somente este documento.

## Veredito

O redesign público está **próximo da direção proposta**, mas ainda não está concluído. A identidade, a hierarquia do hero, a oferta, o diretório e a entrada são consistentes nos dois temas observados. No perfil móvel, o agendamento agora vem antes das avaliações completas. Não há motivo para reconstruir essas partes.

Restam três questões que afetam confiança mais do que aparência: o texto do sinal Pix sugere que a vaga fica garantida antes da aprovação; a nota do perfil usa apenas as três avaliações carregadas, enquanto o diretório calcula a nota sobre todas; e a imagem principal da home continua sendo uma composição manual, embora o plano peça uma captura do painel real. As miniaturas da home também continuam difíceis de ler no celular. Não há dados de conversão para chamar qualquer uma dessas mudanças de ganho comprovado.

## Escopo e evidência

Abri novamente a home em **1440 px escuro** e **390 px claro**, o diretório em **1440 px e 390 px escuro**, o perfil `/p/anthonitattoo` em **1440 px escuro** e **390 px claro**, e a entrada em **1440 px escuro**. Comparei as telas renderizadas com os componentes e as consultas que fornecem seus dados. Esta foi uma inspeção visual pontual; não medi contraste, desempenho ou conversão e não percorri as etapas posteriores da reserva no navegador.

Sem uma sessão autenticada, `/painel` responde com redirecionamento para `/entrar`. Por isso, **não é possível afirmar que o painel e os diálogos atuais estejam visualmente aprovados** apenas com esta revisão. O selo “Development mode” e o indicador “1 Issue” pertencem às capturas locais; sua presença aqui não prova defeito em produção.

## O que mudou desde o Review 2

| Item | Situação atual | Evidência |
| --- | --- | --- |
| Perfil móvel com avaliações antes da reserva | **Corrigido.** Nome, nota resumida, local e CTA antecedem a escolha de serviço; avaliações completas vêm depois do formulário em 390 px. | `src/app/p/[slug]/page.tsx:89-113`; captura móvel atual. |
| Fuso horário sem explicação | **Corrigido no código.** O fuso é descrito na etapa de horário e repetido no resumo. | `src/modulos/agenda/componentes/fluxo-reserva.tsx:419-427` e `:606-619`. A leitura dessas duas etapas não foi observada no navegador. |
| Serviço incompatível simplesmente desabilitado | **Corrigido no código.** Há uma explicação textual associada ao controle. | `src/modulos/agenda/componentes/fluxo-reserva.tsx:310-343` e `:380-393`. |
| Endereço terminado em “nº” | **Corrigido na apresentação.** A amostra já não mostra esse fragmento. O endereço ainda aparece apenas como rua. | `src/modulos/perfis/componentes/perfil-publico.tsx:25-38`; captura do perfil. |
| Preview do painel com datas passadas e chamado de “visão real” | **Corrigido em parte.** As datas no arquivo atual são futuras e a legenda diz “Demonstração”. A imagem ainda é criada por HTML separado. | `src/app/page.tsx:90-99`; `scripts/gerar-prints-dashboard.mjs:12-31` e `:146-169`. |
| Prova visual pequena na home | **Melhorou no texto, persiste na imagem.** As legendas agora indicam valores, sinal e ação; os detalhes internos continuam diminutos em 390 px. | `src/app/page.tsx:191-276`; captura móvel atual. |

As correções já registradas no primeiro e no segundo review também permanecem: Stripe e Pix estão distinguidos no rodapé, o Clerk mostra agendaJá, o diretório não corta os nomes nem atribui estrela a quem não tem avaliação, e o painel vazio tem próximos passos no código. Não reabra esses itens sem evidência nova.

## Achados atuais, por prioridade

### P0 — O sinal Pix é descrito como garantia antes da aprovação

Na revisão final da reserva, o destaque monetário diz **“Sinal / Entrada para garantir a vaga (Pix)”** (`src/modulos/agenda/componentes/fluxo-reserva.tsx:631-647`). Mais abaixo, a própria página informa que o pedido **aguarda a decisão do profissional** (`:767-769`). O hero também diz que cada reserva só é confirmada depois da aprovação (`src/app/page.tsx:51-58`). O cliente pode interpretar “garantir a vaga” como confirmação decorrente do Pix, justamente no trecho em que decide se aceita o pagamento.

**Direção:** use uma descrição neutra do valor antecipado e explicite, junto dele, que o profissional deve conferir o recebimento e aprovar a reserva. Preserve total, sinal e restante; não altere a regra de cobrança.

**Aceite:** na etapa final, nenhum rótulo de pagamento promete vaga garantida antes da aprovação humana. A condição não depende de o cliente localizar a nota pequena no fim do formulário.

### P1 — A nota do perfil pode divergir da nota do diretório

O perfil carrega somente **três avaliações** (`src/app/p/[slug]/page.tsx:72-79`) e calcula média e contagem com esse subconjunto (`src/modulos/perfis/componentes/perfil-publico.tsx:107-146`). O diretório calcula média e contagem sobre **todas** as avaliações do profissional (`src/modulos/perfis/acoes.ts:255-277`). Na amostra observada há três avaliações, então os números coincidem; **a divergência surgirá quando houver mais de três** ou quando as últimas três tiverem notas diferentes da média histórica. O cabeçalho do perfil não informa que mostra apenas uma amostra.

**Direção:** faça o resumo do perfil usar a mesma média e a mesma contagem totais exibidas no diretório. Continue mostrando três depoimentos recentes como amostra, identificando-os como tal se necessário. Não calcule a nota geral a partir da lista paginada.

**Aceite:** para um profissional com mais de três avaliações, nota e quantidade coincidem no cartão do diretório e no cabeçalho do perfil; a lista de três comentários não altera esse resumo.

### P1 — Falha ao buscar avaliações aparece como ausência de avaliações

Quando `listarAvaliacoesPublicasAction` falha, a página troca o resultado por uma lista vazia (`src/app/p/[slug]/page.tsx:79`). A seção então diz **“Ainda não há avaliações publicadas”** (`src/modulos/perfis/componentes/perfil-publico.tsx:93-96`). Uma indisponibilidade temporária vira uma afirmação incorreta sobre a reputação do profissional. Isso contraria a regra de estados do plano: uma falha de consulta não pode parecer lista vazia.

**Direção:** diferencie erro de consulta e ausência real de avaliações, mantendo o agendamento utilizável. Mostre um aviso curto e recuperável na área de avaliações quando a consulta falhar; não invente nota ou contagem.

**Aceite:** com falha da consulta, o perfil continua disponível para reservar e não afirma que o profissional não possui avaliações.

### P1 — A demonstração do painel ainda não cumpre a exigência de captura real

A legenda agora diz corretamente **“Demonstração da interface do painel”** e as datas do arquivo atual são futuras. Essa correção remove a afirmação enganosa do Review 2. A origem, porém, continua sendo um HTML montado em `scripts/gerar-prints-dashboard.mjs:12-143` e fotografado com `setContent` em `:146-169`; não é a rota autenticada `/painel`. O plano pede capturas reais do produto (`Planejamento/plano-redesign.md:13` e `:32`). A composição também omite a navegação lateral vista na captura antiga do painel, então serve como ilustração de conteúdo, não como prova de fidelidade da tela completa.

**Direção:** capture o painel renderizado com conta de demonstração e dados consentidos, em claro e escuro, ou mantenha a peça explicitamente como ilustração e registre que o critério de captura real do plano ainda não foi entregue. Preserve as versões anteriores. Não redesenhe o dashboard apenas para fazer a imagem coincidir.

**Aceite:** ao chamar a imagem de captura do produto, ela corresponde à rota atual em hierarquia, rótulos, estados e estrutura; a condição de demonstração permanece clara quando houver dados de exemplo.

### P2 — As miniaturas comunicam o assunto, mas não deixam inspecionar o produto no celular

Na primeira dobra de 390 px, a prévia do dashboard cabe abaixo do CTA, porém nomes, valores e botões internos ficam pequenos demais para leitura confortável. Agenda e catálogo repetem o mesmo efeito ao mostrar telas amplas em contêineres estreitos. O texto ao redor já explica melhor o benefício; a imagem ainda não permite conferir esse benefício sem ampliação. O plano pede recortes legíveis de telas reais. Como orientação de acessibilidade, conteúdo informativo presente em imagem deve ter uma alternativa textual equivalente; esta revisão **não** declara uma falha WCAG medida. [Referência: W3C, conteúdo não textual](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content).

**Direção:** depois de obter a captura real do painel, escolha um único detalhe verificável por imagem no celular: pendência, horário, preço com regra de cobrança ou ação de conferência. Mantenha a legenda factual e o contexto no texto da seção. Preserve as imagens originais para comparação.

**Aceite:** em 390 px, o detalhe que sustenta cada promessa pode ser reconhecido sem zoom; a seção continua inteligível caso a imagem não seja vista.

### P2 — O local exibido no perfil de amostra continua insuficiente para atendimento presencial

A limpeza visual retirou o “nº” vazio, mas `/p/anthonitattoo` agora mostra somente **“Rua Monsenhor Jason - Sílvio Romero”**. O cartão do diretório informa **Lagarto, SE**; o perfil não une essas informações no mesmo bloco de localização (`src/modulos/perfis/componentes/perfil-publico.tsx:152-165`). Este é um problema de conteúdo e apresentação para a amostra observada, não um defeito de todos os perfis.

**Direção:** exiba cidade/UF junto do endereço público disponível e peça ao profissional que complete número ou referência quando forem necessários para encontrar o local. Não invente número nem exponha endereço que o profissional não decidiu publicar.

**Aceite:** na amostra de atendimento presencial, a pessoa identifica ao menos rua e cidade/UF no mesmo contexto; um número ausente não aparece como fragmento de texto.

## Conformidade com `plano-redesign.md`

| Critério | Estado nesta revisão |
| --- | --- |
| Marca, temas, tipografia, CTA e oferta | **Atendido nas telas públicas vistas.** A home tem promessa, ação principal e teste de 14 dias claros em 390 px. |
| Diretório e perfil móvel orientados ao agendamento | **Atendido na amostra.** Filtros e cartões são legíveis; o perfil prioriza reserva antes das avaliações completas. |
| Regra de pagamento e confirmação sem ambiguidade | **Parcial.** A operação é explicada corretamente na home e no fim do formulário, mas “garantir a vaga” contradiz essa condição na área do sinal. |
| Nota e estados confiáveis | **Parcial.** A nota do perfil usa três itens; erro de consulta vira ausência de avaliações. |
| Prova visual de telas reais e legíveis | **Parcial.** A prévia do painel está rotulada como demonstração e tem datas coerentes; ainda é montada fora da aplicação e pequena no celular. |
| Painel e diálogos vistos no estado atual | **Não demonstrado.** Exigem sessão autenticada; código e demonstração não substituem essa inspeção. |

## Checklist direto para a próxima execução

- [ ] Remova a promessa de vaga garantida do destaque do sinal Pix e deixe a condição de conferência e aprovação próxima do valor.
- [ ] Unifique média e contagem de avaliações entre diretório e perfil; mantenha três comentários apenas como amostra.
- [ ] Diferencie erro de consulta de “nenhuma avaliação”, sem bloquear o agendamento.
- [ ] Obtenha captura real de `/painel` para a home, em ambos os temas, ou registre explicitamente que a peça atual é apenas ilustrativa e que esse item do plano continua aberto.
- [ ] Reenquadre os prints da home em 390 px para mostrar um detalhe legível por promessa, preservando os originais.
- [ ] Complete o contexto de localização do perfil de amostra sem inventar dados privados.
- [ ] Com sessão autorizada, confira visualmente painel com pendência, vazio e um diálogo de decisão antes de encerrar a revisão do SaaS inteiro.

## Reavaliação desta análise

Conferi novamente cada item do Review 2 contra o navegador e o código atual. Retirei das pendências a ordem do perfil móvel, o fuso explícito, a explicação de incompatibilidade, o “nº” solto e as datas vencidas da demonstração. Rebaixei a antiga acusação de “visão real” porque a legenda foi corrigida; o que resta é uma divergência objetiva com o plano de capturas reais. Mantive como novos achados apenas contradições verificáveis no texto de pagamento e no tratamento das avaliações. Assim, o trabalho seguinte pode ser pequeno e preciso, preservando as partes que já cumprem seu papel.
