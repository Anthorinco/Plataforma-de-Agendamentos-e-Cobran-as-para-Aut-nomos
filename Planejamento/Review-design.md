# Review de design do agendaJá

**Data da revisão:** 17 de setembro de 2026. **Objeto:** implementação presente no diretório de trabalho, quatro capturas fornecidas pelo usuário e `Planejamento/plano-redesign.md`. **Escopo desta entrega:** avaliação; nenhum arquivo de aplicação foi alterado.

## Veredito

**A direção está correta, mas o redesign ainda não está concluído conforme o plano.** A identidade preto quente/bege no escuro, a tipografia, o CTA principal, a oferta comercial, a navegação curta do painel e a ordem operacional de pendências, atendimentos e métricas formam uma base coerente para o SaaS. A interface não parece um template genérico na primeira dobra. O problema principal está na distância entre o produto real e a prova visual da home: o print de destaque retrata uma hierarquia anterior e os demais prints aparecem pequenos demais para comunicar seus detalhes. Também há uma afirmação sobre pagamentos no rodapé que confunde Stripe com o Pix recebido pelo profissional.

**Não há base para afirmar que esta é a melhor forma possível ou que a conversão aumentou.** As imagens cobrem apenas desktop no tema escuro, o painel aparece sem reservas e nenhum estado móvel, tema claro ou jornada pública completa foi mostrado. A revisão de código sustenta o diagnóstico abaixo, mas não substitui observar as interações nesses estados.

## Método e limite da evidência

- Comparei o plano com a home, diretório, shell de autenticação, painel, componentes de reserva e diálogo, tokens globais e as quatro imagens enviadas.
- Li o código atual, inclusive mudanças ainda não confirmadas no Git. As capturas exibem o indicador local “1 Issue”; a tela de entrada mostra “Development mode”. São sinais do ambiente de desenvolvimento nas imagens, não prova de que apareçam em produção nem diagnóstico da causa do aviso.
- Consultei as [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md) para conferir padrões de foco, rótulos, estados e conteúdo. Não fiz auditoria automatizada de acessibilidade nem medição de conversão.
- Rodei apenas `npm run lint`, que terminou sem erros. Não executei build, testes E2E ou integrações. O lint não valida fidelidade visual, contraste renderizado nem o aviso “1 Issue”.

## O que está bem resolvido e deve ser preservado

| Área | Evidência | Decisão |
| --- | --- | --- |
| Identidade | A home, o diretório, a entrada e o painel compartilham logo, carvão/bege e títulos Archivo; `src/app/globals.css:39` e `src/app/layout.tsx:12`. | Preserve a marca e os dois temas. Não introduza gradientes, outra família tipográfica ou um novo kit visual. |
| Entrada comercial | O hero explica horário, Pix direto e aprovação humana, com um CTA evidente; `src/app/page.tsx:47`. O teste de 14 dias aparece separado da política de reembolso de 7 dias; `src/app/page.tsx:71` e `src/app/page.tsx:267`. | Preserve promessa, CTA e distinção entre teste e reembolso. |
| Oferta | Preços vêm de `PLANO_MENSAL`, `PLANO_MENSAL_LEGADO` e `PLANO_ANUAL`, segundo configuração; `src/app/page.tsx:38` e `src/app/page.tsx:290`. O anual explica valor cobrado e equivalente mensal. | Preserve a fonte única de preço e a explicação da cobrança. |
| Diretório | Filtros refletem a URL, têm rótulos e atualizam os resultados; `src/modulos/perfis/componentes/diretorio-profissionais.tsx:52` e `src/modulos/perfis/componentes/diretorio-profissionais.tsx:226`. O cartão inteiro é um link. | Preserve a busca, filtros, contagem e navegação. |
| Operação | O painel mostra pendências quando existem, depois próximos atendimentos e resumo financeiro; `src/app/painel/page.tsx:129`, `src/app/painel/page.tsx:162` e `src/app/painel/page.tsx:197`. A barra lateral tem cinco destinos principais. | Preserve esta hierarquia e os rótulos financeiros precisos. |
| Reserva | O fluxo público mantém três etapas na página, sem empilhar modais; `src/modulos/agenda/componentes/fluxo-reserva.tsx:206`. O diálogo de decisão agora mostra cliente, serviço, valor e horário; `src/modulos/agenda/componentes/dialog-acao-reserva.tsx:114`. | Preserve etapas, regras, confirmação humana e resumo contextual. |

## Achados priorizados

### P0 — Corrigir antes de usar a home como apresentação final

**1. O print principal contradiz a hierarquia atual do painel.** Na primeira imagem, o print do hero coloca três métricas acima dos próximos atendimentos; na quarta imagem e no código atual, os próximos atendimentos vêm antes das métricas. A home ainda carrega `dashboard-claro-v2.webp` e `dashboard-escuro-v2.webp` em `src/app/page.tsx:90`. O plano já identificou a divergência em `Planejamento/plano-redesign.md:32` e exigiu nova captura em `Planejamento/plano-redesign.md:140`.

**Direção:** capture novamente o painel real nos dois temas, com dados de demonstração identificados e na ordem da interface atual. Grave versões novas sem apagar as anteriores. Só depois ajuste o enquadramento do hero. **Aceite:** imagem, legenda e painel atual apresentam a mesma ordem e os mesmos rótulos; não há estado ou dado fictício apresentado como uso real.

**2. O rodapé confunde o meio de cobrança do SaaS com o pagamento do atendimento.** A frase “Pagamentos seguros e criptografados via Stripe” em `src/componentes/rodape-publico.tsx:20` aparece em páginas que afirmam que o Pix do serviço vai direto à conta do profissional. A arquitetura reserva o Stripe à assinatura mensal/anual (`Planejamento/Arquitetura.md:948`), enquanto a conferência do Pix cabe ao profissional (`src/modulos/agenda/componentes/painel-reserva-cliente.tsx:729`). Essa ambiguidade atinge a confiança na etapa de compra e na de reserva.

**Direção:** identifique explicitamente que o Stripe processa a assinatura do agendaJá. Mantenha o pagamento do atendimento descrito como direto ao profissional e sujeito à conferência dele. **Aceite:** nenhuma frase pública sugere que o Stripe processa o Pix dos serviços ou que o agendaJá confirma recebimento bancário automaticamente.

### P1 — Melhorar clareza e continuidade do produto

**3. A prova visual da home continua difícil de ler e repetitiva.** O componente `MolduraProduto` apresenta toda a tela em proporção 16:10 (`src/componentes/landing/moldura-produto.tsx:28`). No hero, a tela inteira é reduzida a menos da metade da largura da página; abaixo, agenda, serviços e pagamento repetem a mesma moldura (`src/app/page.tsx:164`, `src/app/page.tsx:207` e `src/app/page.tsx:232`). Na primeira captura, valores, horários e botões dentro dos prints já exigem esforço para leitura. Os dois blocos finais receberam cartões iguais, mantendo a repetição que o plano mandava reduzir (`Planejamento/plano-redesign.md:93`).

**Direção:** mantenha prints autênticos, mas mostre recortes reais e legíveis do ponto que cada seção promete provar: pendência no painel, horário na agenda, regra no serviço e decisão de pagamento. Evite duas vitrines simétricas de captura completa. **Aceite:** cada seção revela seu dado principal sem ampliar a página; os quatro registros não parecem variações do mesmo cartão.

**4. A tela de entrada ainda expõe outra identidade no formulário.** A terceira imagem traz “para continuar em SaaS Agendamentos” dentro do Clerk, apesar do logo agendaJá no shell. `src/componentes/shell-autenticacao.tsx:13` cria corretamente a moldura da marca e `src/app/layout.tsx:61` configura a aparência do provedor; o nome mostrado pode depender da configuração da instância Clerk. O selo “Development mode” pertence ao ambiente de desenvolvimento e deve ser tratado separadamente.

**Direção:** alinhe o nome e os textos da instância de autenticação à marca agendaJá; confirme a aparência na instância que será usada em produção. **Aceite:** o usuário vê o mesmo nome do produto antes e dentro do formulário. Não use esta captura de desenvolvimento como imagem final de marketing.

**5. O diretório esconde nomes e usa estrela quando não há avaliação.** Na segunda imagem, vários nomes terminam em reticências. O código força uma linha truncada no nome (`src/modulos/perfis/componentes/diretorio-profissionais.tsx:96`) e quatro colunas em telas largas (`src/modulos/perfis/componentes/diretorio-profissionais.tsx:366`). O ícone de estrela aparece inclusive quando `mediaAvaliacoes` é nula e o texto diz “Novo na plataforma” (`src/modulos/perfis/componentes/diretorio-profissionais.tsx:109`). O nome é a principal informação de escolha; a estrela sugere avaliação inexistente.

**Direção:** permita até duas linhas para nomes e, se necessário, use três colunas em larguras em que o título perca sentido. Para perfis sem avaliação, mostre apenas “Novo na plataforma” em estilo neutro, sem estrela. **Aceite:** nomes longos continuam reconhecíveis e a ausência de avaliação não se parece com nota positiva.

**6. Um texto de diálogo promete comparação que não existe no cancelamento.** Para `APROVAR_ALTERACAO`, `src/modulos/agenda/componentes/dialog-acao-reserva.tsx:85` sempre diz “Confira a comparação de horários abaixo”, mas a comparação só é renderizada quando há `novoInicio` (`src/modulos/agenda/componentes/dialog-acao-reserva.tsx:141`). Pedidos de cancelamento não têm novo horário. A melhoria do resumo está correta, mas a mensagem falha em um estado do mesmo diálogo.

**Direção:** faça título e descrição refletirem remarcação ou cancelamento. No cancelamento, mostre a consequência para a reserva atual e a informação que o profissional precisa decidir. **Aceite:** nenhum diálogo pede para comparar horários quando a ação é cancelar.

### P2 — Acabamento e estados de baixa atividade

**7. O painel sem atendimentos informa o vazio, mas não orienta a próxima ação.** A quarta imagem mostra uma grande área vazia depois de “Nenhum atendimento nos próximos 7 dias” e três valores zerados. Esse texto vem de `src/app/painel/page.tsx:168`; o bloco de pendências não aparece quando a lista está vazia, por decisão correta de `src/modulos/agenda/componentes/reservas-pendentes.tsx:65`. A tela é honesta, porém passiva para quem já concluiu o perfil.

**Direção:** associe ao vazio uma ação já válida para o estado real do perfil, como abrir a agenda ou compartilhar o link público quando disponível. Não sugira cadastrar serviços ou horários se já estiverem configurados. **Aceite:** o usuário sem atendimentos entende o próximo passo sem ver conteúdo inventado ou um segundo CTA que concorra com pendências futuras.

**8. Alguns textos de confiança ainda soam genéricos ou exigem conferência.** “A plataforma definitiva” (`src/componentes/rodape-publico.tsx:16`) não demonstra um benefício específico. A captura e `src/componentes/rodape-publico.tsx:118` exibem um endereço pessoal de suporte; `src/app/contato/page.tsx:61` promete tempo médio de resposta inferior a 24 horas úteis. Não há evidência nesta revisão para confirmar esse prazo. O problema não é ter um canal pessoal, e sim apresentar afirmações institucionais sem contexto verificável.

**Direção:** troque superlativo por uma descrição concreta da agenda, reserva e confirmação; confira o prazo de suporte com a operação real. Se houver canal oficial, use-o de forma consistente; preserve um contato verdadeiro enquanto não houver. **Aceite:** todo sinal de confiança da página é específico e sustentado pelo serviço prestado.

## Conformidade com o plano de redesign

| Critério do plano | Estado nesta revisão | Evidência ou lacuna |
| --- | --- | --- |
| Preservar marca, fontes, dois temas e navegação | **Atendido no código e nas imagens escuras.** | Logo, Archivo/Source Sans 3, tokens semânticos, cinco destinos do painel. O tema claro não foi mostrado nas capturas. |
| Oferta clara e CTA único por contexto | **Atendido em grande parte.** | Home distingue 14 dias de teste e 7 dias da política de reembolso; preços vêm da configuração. O rodapé ainda embaralha o papel do Stripe. |
| Prova com telas atuais e legíveis | **Não atendido.** | Print do dashboard está defasado; telas completas ficam pequenas; bloco de serviços e pagamento repete moldura. |
| Reserva pública preservada; diálogo contextual | **Atendido no código, com ressalva.** | Três etapas e resumo do diálogo estão presentes. O texto do cancelamento diverge do estado. Não há captura desses fluxos para validar leitura visual. |
| Pendências antes das métricas e estados honestos | **Atendido no código.** | Painel põe pendências primeiro, separa recebido informado, pendente e previsto. A captura só mostra o caso sem pendências. |
| Diretório escaneável e confiança real | **Parcial.** | Busca e filtros funcionam por URL; nomes cortados e estrela sem nota prejudicam escolha. |
| Revisão visual claro/escuro e mobile | **Não demonstrado.** | Quatro imagens de desktop escuro; indicador de desenvolvimento visível. |

## Ordem recomendada de correção

1. Corrija a afirmação sobre Stripe e Pix e alinhe o nome exibido pelo Clerk. São detalhes pequenos que afetam confiança.
2. Renove o par de prints do dashboard com a interface atual. Depois ajuste os enquadramentos e a variedade da home usando apenas telas reais.
3. Melhore os cartões do diretório e a mensagem do diálogo de cancelamento; são problemas concretos de compreensão.
4. Dê uma próxima ação ao painel vazio baseada no estado real do profissional. Preserve pendências como prioridade quando aparecerem.
5. Revise uma amostra curta de mobile e tema claro antes de declarar o design pronto. Resolva ou documente a origem do indicador local “1 Issue” sem presumir que seja um defeito de produção.

**Conclusão:** o SaaS já tem uma linguagem visual consistente e uma estrutura operacional boa. A implementação atual cumpre parte importante do plano, mas ainda falha na prova visual, em dois pontos de confiança e em detalhes de descoberta/estado. Corrigir esses itens elevará a percepção de qualidade sem substituir os fluxos que já funcionam.
