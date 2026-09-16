# Análise de mercado e nova oferta da agendaJá

**Data da consulta:** 16/09/2026. **Público:** profissional autônomo que atende com hora marcada. **Decisão implementada no código:** uma única oferta de recursos com cobrança mensal ou anual. Os números abaixo são hipóteses comerciais; não há dados internos de conversão, permanência, CAC ou custo por assinante suficientes para afirmar o preço de lucro máximo.

## 1. Mercado observado

| Oferta pública | Preço anunciado | Leitura para a agendaJá |
| --- | ---: | --- |
| [AgendPro](https://agendpro.com.br/) | Essencial R$ 29/mês | Entrada acessível; oferece plano gratuito e WhatsApp nos pagos. |
| [Vibe Agenda](https://vibeagenda.com.br/) | Starter R$ 39,90/mês | Referência próxima para um profissional, agenda e automações. |
| [Agende-me](https://www.agende-me.com/) | Profissional R$ 59,90/mês; R$ 44,90/mês no anual | Inclui automações no WhatsApp e cobrança de sinal; comunica a economia anual. |
| [Booksy Brasil](https://biz.booksy.com/pt-br/precos) | R$ 99,99/mês + impostos | Produto com marketplace, marketing e outras funções; serve como teto contextual, não como comparável direto. |

Preços e escopos são os publicados pelos próprios fornecedores na data acima. Testes gratuitos, limites, tributos e recursos diferem. A agendaJá não deve prometer marketplace, equipe, pagamentos Pix processados pela plataforma ou disparos ilimitados só porque concorrentes os oferecem.

## 2. Modelos mentais usados na oferta

1. **Preço de referência:** comparar 12 mensalidades de R$ 39,90 com R$ 358,80 anuais torna a economia de R$ 120 verificável. Não usar preço antigo riscado como se fosse uma promoção permanente.
2. **Redução de risco:** os 14 dias de teste sem cartão começam após salvar o perfil; o prazo de reembolso da contratação inicial é separado. As duas condições devem aparecer sem ambiguidade.
3. **Escolha simples:** duas periodicidades para os mesmos recursos evitam explicar limites fictícios de planos. A pesquisa clássica sobre alternativas dominadas mostra que um chamariz pode mudar escolhas; [não há necessidade de criar um plano inferior artificial](https://people.duke.edu/~jch8/bio/Papers/Huber%20Payne%20Puto%201982%20JoCR.pdf).
4. **Enquadramento da cobrança:** o anual mostra o equivalente mensal **e**, com igual clareza, o total cobrado antecipadamente. O cliente pode comparar fluxo de caixa com economia sem surpresa no checkout.
5. **Valor percebido:** a comunicação prioriza agendamento autônomo, controle da confirmação e registro de sinal/Pix externo, que já existem no produto. Benefícios não comprovados, como aumento garantido de receita, ficam fora da oferta.
6. **Confiança e preço justo:** cancelamento da renovação, período de acesso e recursos iguais ficam explícitos. Preços terminados em 90 facilitam a leitura, mas não são tratados como mecanismo garantido de conversão; um [experimento online amplo não reproduziu certos efeitos de dígitos de preço](https://pmc.ncbi.nlm.nih.gov/articles/PMC9387778/).

## 3. Proposta aplicada

| Ciclo | Preço | Cobrança | Recursos |
| --- | ---: | --- | --- |
| Mensal | **R$ 39,90** | R$ 39,90 a cada mês | Todos os recursos atuais |
| Anual | **R$ 358,80** | R$ 358,80 antecipados a cada ano | Os mesmos recursos atuais |

O anual equivale a R$ 29,90 por mês e economiza R$ 120 em relação a 12 mensalidades novas (25,06%). A tarifa mensal anterior de R$ 29,99 permanece disponível para assinaturas já existentes; não haverá migração automática nem alteração retroativa de cobranças. A oferta nova só aparece quando os **dois** novos Price IDs Stripe estiverem configurados. Se faltar um, o produto continua a mostrar e cobrar o preço mensal antigo, evitando preço anunciado diferente do checkout.

### Economia unitária ilustrativa

Usando apenas as tarifas públicas de referência do [Stripe Billing Brasil](https://stripe.com/br/billing/pricing) (0,7% do volume de Billing e 3,99% + R$ 0,50 por cobrança de cartão bem-sucedida), antes de tributos, infraestrutura, suporte, estornos e CAC:

| Cobrança | Receita após essas tarifas, aproximada |
| --- | ---: |
| Mensal antigo R$ 29,99 | R$ 28,08 por cobrança |
| Mensal novo R$ 39,90 | R$ 37,53 por cobrança |
| Anual R$ 358,80 | R$ 341,47 por cobrança anual (R$ 28,46/mês equivalente) |

O anual supera a receita líquida de cerca de **9,1 mensalidades novas**. Se a permanência média de quem escolheria o mensal for maior que isso, o desconto anual reduz a receita direta por cliente, embora antecipe caixa e possa reduzir inadimplência e rotatividade. A mensalidade nova toleraria, em receita por cobrança, aproximadamente 25% menos assinantes pagantes que a antiga antes de ficar abaixo da receita anterior; a conversão real pode mudar, portanto isso não é previsão de lucro. Tarifas negociadas, Pix/cartões internacionais e impostos alteram a conta.

## 4. Como validar lucro, sem confundir com cliques

- **Métrica principal:** margem de contribuição por visitante qualificado da página de preços após 60 a 90 dias. Calcular receita recebida menos Stripe, infraestrutura variável, suporte, estornos e CAC atribuível.
- **Métricas de diagnóstico:** cadastro iniciado, teste ativado, checkout iniciado, assinatura paga, participação do anual, reembolso em 7 dias, falha de pagamento e retenção por coorte.
- **Comparação:** registrar uma linha de base do preço antigo antes de lançar a oferta nova. Com tráfego suficiente, comparar grupos de novos visitantes expostos à oferta antiga e à nova; com pouco tráfego, usar coortes e interpretar sazonalidade com cautela.
- **Critério de decisão:** manter o novo preço se a margem por visitante crescer sem aumento relevante de reembolsos e reclamações. Rever preço ou apresentação se o valor médio subir, mas a conversão cair além do ganho obtido.

## 5. Configuração necessária para produção

1. Criar no **mesmo produto** Stripe dois novos preços recorrentes em BRL: R$ 39,90 por mês e R$ 358,80 por ano. O preço antigo fica ativo para assinantes atuais. Os preços de recorrência não são editados in loco; criam-se Price IDs novos. [Documentação Stripe](https://docs.stripe.com/billing/subscriptions/change-price).
2. Configurar `STRIPE_PLANO_MENSAL_NOVO_PRICE_ID` e `STRIPE_PLANO_ANUAL_PRICE_ID` na implantação. Conferir os valores e intervalos dos IDs antes de publicar. Não colocar IDs de teste no ambiente Live.
3. No Portal do Cliente Stripe, habilitar troca entre os dois preços se a intenção for permitir que assinantes atuais mudem de ciclo. Trocar entre mês e ano altera a data de cobrança e pode gerar acertos; revisar as regras do portal. [Documentação Stripe](https://docs.stripe.com/customer-management/configure-portal?locale=en-GB).
4. Revisar Termos e Reembolso para o plano anual, em especial cancelamento depois do prazo inicial de 7 dias. O código preserva o acesso até o fim do período pago e não faz reembolso automático proporcional.
5. Publicar a aplicação apenas junto com os dois IDs Live e conferir um checkout de cada periodicidade e a confirmação por webhook. O retorno do navegador não ativa a assinatura por si só.

## Fontes e limites

Preços: páginas oficiais [AgendPro](https://agendpro.com.br/), [Vibe Agenda](https://vibeagenda.com.br/), [Agende-me](https://www.agende-me.com/) e [Booksy](https://biz.booksy.com/pt-br/precos). Economia e tarifas: [Stripe Billing Brasil](https://stripe.com/br/billing/pricing). Psicologia de escolha: [Huber, Payne e Puto (1982)](https://people.duke.edu/~jch8/bio/Papers/Huber%20Payne%20Puto%201982%20JoCR.pdf) e [experimento sobre dígitos de preço](https://pmc.ncbi.nlm.nih.gov/articles/PMC9387778/). Valores externos podem mudar. Esta análise não substitui dados de clientes da agendaJá nem revisão jurídica da política anual.
