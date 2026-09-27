> Documento histórico movido em 27/09/2026. Descreve planos e avaliações da época; não comprova o estado atual do código, testes ou produção. Consulte [a documentação de manutenção](../README.md).

# Plano de implementação: Microsoft Clarity e Google Analytics 4 no agendaJá

Data: 25/09/2026. Este documento é uma instrução de execução para outra IA. **Ainda não implementa os rastreadores.**

## Objetivo e resultado esperado

Medir visitas e navegação nas páginas institucionais públicas do agendaJá com GA4 e Clarity, somente após escolha explícita do visitante. O resultado deve incluir consentimento reversível, política de privacidade atualizada, nenhuma coleta nas rotas sensíveis e comprovação local e na publicação. Não adicionar eventos de negócio nesta primeira etapa.

## Instruções obrigatórias para a IA executora

1. Trabalhe em `/home/anthoni/Coding/AgendaJÁ`. Leia `AGENTS.md` e a documentação pertinente da versão instalada em `node_modules/next/dist/docs/` **antes de escrever código**. Consulte o ai-memory do projeto `workspace=default`, `project=agendaja` para decisões recentes; trate memória como histórico e confira o checkout atual.
2. Antes de editar, execute `git status --short`, leia os arquivos da seção “Mapa do código” e procure novamente por rastreadores ou consentimento existentes. Preserve alterações de outras pessoas. Se já houver integração, adapte sem duplicá-la.
3. Faça a implementação em passos pequenos na ordem abaixo. Não adivinhe IDs, URLs de produção ou configurações de contas. Não imprima conteúdo de `.env` nem de `.env.production`.
4. Não introduza GTM, SDK, banco de dados, endpoints, usuário de teste ou dependência nova sem necessidade comprovada. Use o `next/script` ou mecanismo equivalente já fornecido pelo Next.js instalado, condicionado ao consentimento.
5. Siga a regra de menor coleta: **não carregue GA4 nem Clarity** em rotas que não estejam na lista permitida. Não basta esconder visualmente a ferramenta ou usar consentimento “denied” com o script já carregado, pois isso ainda pode transmitir dados.
6. Pare se faltar uma decisão externa realmente indispensável; conclua todo o código e validação local que for possível e entregue uma lista objetiva do que falta. Nunca afirme que o painel dos fornecedores recebeu eventos sem observá-lo.

## Mapa do código verificado em 25/09/2026

| Arquivo | Situação atual | Uso no plano |
| --- | --- | --- |
| `src/app/layout.tsx` | Layout raiz com Clerk, tema e toaster | Entender o alcance global; não inserir rastreador sem filtro de rota |
| `src/app/page.tsx` | Página inicial pública | Rota principal a medir |
| `src/app/profissionais/page.tsx` | Página institucional pública | Rota a medir |
| `src/app/contato/page.tsx`, `src/app/termos/page.tsx`, `src/app/reembolso/page.tsx`, `src/app/privacidade/page.tsx` | Conteúdo institucional | Rotas a medir, sem capturar formulário ou dados pessoais |
| `src/app/p/[slug]/page.tsx` | Agendamento público com formulário | Excluir |
| `src/app/reserva/[token]/page.tsx` | Reserva por token | Excluir |
| `src/app/painel/**` | Área autenticada, dados de clientes e cobranças | Excluir |
| `src/app/entrar/**`, `src/app/cadastro/**` | Autenticação Clerk | Excluir |
| `src/proxy.ts` | CSP do Clerk em modo `reportOnly` | Conferir violações; alteração mínima das diretivas somente se necessária |
| `.env.example` | Modelo de configuração pública | Documentar IDs públicos opcionais, sem valores reais |
| `src/componentes/rodape-publico.tsx` | Rodapé institucional | Entrada para reabrir preferências |
| `src/app/privacidade/page.tsx` | Política atual não menciona GA4/Clarity | Atualizar descrição e data com revisão humana do texto |

Não foi encontrada integração existente de GA4, Clarity ou mecanismo de consentimento no código inspecionado. O repositório estava sem alterações locais no início deste planejamento. Isso deve ser reconfirmado na execução.

## Decisões de implementação já tomadas

### 1. Rotas e coleta

- Lista **fechada** para medição: `/`, `/profissionais`, `/contato`, `/termos`, `/reembolso`, `/privacidade`. Comparar o `pathname` exato; tratar barra final de forma consistente. Novas rotas começam excluídas até revisão explícita.
- Rotas de agendamento `/p/*`, reserva `/reserva/*`, autenticação e painel jamais recebem scripts nem chamadas. Não enviar `user_id`, nome, e-mail, telefone, slug de profissional, token de reserva, termos de busca, URL com query string, títulos contendo dados de pessoas ou atributos do Clerk.
- Essa primeira etapa mede páginas e interações automáticas padrão. Não criar eventos de conversão, identificadores customizados, associação Clarity↔GA4 ou funis.
- Se a navegação por `next/link` mantiver um rastreador já carregado ao sair da lista permitida, **não declare a exclusão como resolvida**. Garanta uma fronteira de documento completa ao cruzar de página medida para rota excluída, usando navegação HTML normal nesses links, ou outra solução pequena cujo bloqueio tenha sido observado no navegador. Confirme também o caminho de volta e o botão Voltar. Não confie apenas no desmontar de um componente: scripts de terceiros podem continuar ativos.

### 2. Consentimento

- Estado inicial: sem decisão. Exibir aviso discreto e acessível nas páginas permitidas, com ações de igual clareza: **Aceitar métricas** e **Recusar métricas**, além de link para `/privacidade`. O aviso não pode bloquear agendamento, login nem navegação.
- Guardar apenas a escolha `accepted` ou `rejected` em armazenamento local de primeira parte, com nome versionado (ex.: `agendaja.analyticsConsent.v1`). Tratar storage indisponível/corrompido como ausência de consentimento. Nenhum cookie próprio de consentimento é obrigatório nesta versão.
- `accepted`: carregar ambos os serviços uma única vez no documento e medir a página atual. `rejected` ou sem escolha: nenhum pedido a `googletagmanager.com`, `google-analytics.com`, `clarity.ms` ou `c.clarity.ms`, nem cookies dessas ferramentas. Se só um ID estiver configurado, carregar apenas esse serviço.
- Adicionar **Preferências de métricas** no rodapé institucional. Permitir mudar a decisão. Ao revogar, guardar `rejected` e fazer recarga completa da página para encerrar a instância de rastreio já carregada. Verificar e limpar cookies analíticos próprios criados pela integração, sem apagar cookies de autenticação do Clerk ou de outros serviços. A limpeza precisa considerar nomes reais, domínio e caminho observados no navegador; não usar uma exclusão genérica de todos os cookies.
- Não tratar navegação no site, silêncio ou uso de serviço essencial como aceitação.
- Estratégia deliberada: carregamento bloqueado até aceitação, correspondente ao **basic consent mode** do Google. Não adicionar consent mode avançado ou chamadas de “denied” a uma tag carregada, pois o objetivo aqui é nenhum envio antes do aceite.

### 3. IDs e ambientes

- Usar `NEXT_PUBLIC_GA_MEASUREMENT_ID` no formato `G-...` e `NEXT_PUBLIC_CLARITY_PROJECT_ID` como ID de projeto. São identificadores publicados no navegador, **não segredos**. Só renderizar script se o valor existir e estiver plausivelmente válido; não colocar valor fictício funcional.
- Acrescentar as duas chaves vazias em `.env.example` com comentários. O responsável pela conta cria a propriedade GA4 e o projeto Clarity e configura os valores no ambiente local e na hospedagem. Usar propriedades separadas para desenvolvimento e produção, ou deixar a coleta local desligada; nunca misturar tráfego de teste com produção inadvertidamente.
- IDs `NEXT_PUBLIC_*` são incorporados ao bundle no build do Next.js: após configurar a hospedagem, fazer novo build/deploy. Uma mudança apenas nas variáveis do projeto já publicado não prova ativação do bundle atual.

## Passos de execução, um de cada vez

### Etapa A — Preparar e conferir

1. Confirme a lista de rotas com `rg --files src/app | rg '/page\\.tsx$'` e inspecione links institucionais que saem para `/p/*`, `/entrar`, `/cadastro` e `/painel`.
2. Confirme se há configuração de GA4/Clarity via `rg -n -i 'clarity|gtag|googletagmanager|google-analytics|analyticsConsent' src .env.example`. Procure apenas nomes de variáveis nos `.env` privados, sem imprimir valores.
3. Leia `src/proxy.ts`; a CSP está em `reportOnly`. Depois da implementação, verifique se relatórios apontam para hosts novos. Se houver mudança, adicione apenas origens necessárias em `script-src`/`connect-src`/`img-src`, preservando Clerk, Mercado Pago e outras diretivas. Não use `*`.

### Etapa B — Criar camada pequena de consentimento e instalação

1. Crie um componente cliente pequeno para banner, preferência persistida e instalação condicionada. Mantenha estado inicial sem consentimento até ler o storage no cliente. Evite renderizar script no HTML do servidor com base numa escolha desconhecida.
2. Monte esse componente apenas onde a lista fechada de rotas permita. O local pode ser o layout raiz com guarda exata de `usePathname()`, desde que o teste de navegação da etapa E prove que scripts não continuam coletando em rotas excluídas. Se isso não puder ser garantido com a estrutura atual, prefira um layout dedicado às páginas institucionais e ajuste os links que cruzam a fronteira para recarregar o documento. Escolha a menor solução que passe no teste; registre a escolha no resumo.
3. Para GA4, use uma única instalação `gtag.js` com o Measurement ID correto, sem Google Tag Manager e sem outro pacote. Habilite apenas a configuração padrão de `page_view` e confirme no painel GA4 que Enhanced Measurement considera mudanças no histórico da SPA. Não envie `page_view` manual em paralelo. Se o comportamento de navegação não funcionar, escolha **um** método: automático ou manual, e documente o ajuste da configuração do GA4 para evitar duplicidade.
4. Para Clarity, use o snippet oficial do projeto com o ID, executado uma vez após o aceite. Nas configurações da conta, desative cookies por padrão/ative consentimento conforme a tela atual do Clarity e configure mascaramento estrito inicialmente. O `consentv2` é a API atual caso se opte por carregar Clarity antes da decisão; nesta implementação o script fica inteiramente bloqueado até o aceite. Se a configuração do projeto exigir sinal explícito após carregar, envie `consentv2` com `analytics_Storage: "granted"` e `ad_Storage: "denied"`; não conceda consentimento de anúncios. Verifique os nomes exatos das chaves na documentação.
5. Trate falha de script sem afetar a navegação do app. Não use lógica de servidor, Server Actions ou banco de dados para registrar a preferência nesta primeira versão.

### Etapa C — Interface e texto

1. Exiba o aviso em português, com frase concreta: “Usamos Google Analytics e Microsoft Clarity para entender o uso das páginas institucionais. Eles só são ativados se você aceitar.” Inclua link “Saiba mais” para `/privacidade`.
2. Garanta foco por teclado, nomes claros dos botões, tamanho de toque móvel, contraste e leitura em 320 px. Respeite visual e fontes atuais; não faça redesign da página.
3. No rodapé institucional, acrescente o acesso às preferências. Ao clicar, abra novamente o controle de escolha, inclusive após rejeição anterior.

### Etapa D — Privacidade e configurações das contas

1. Atualize `src/app/privacidade/page.tsx`: nomeie Google Analytics 4 e Microsoft Clarity, finalidades limitadas às páginas institucionais, tipos gerais de dados de navegação, cookies apenas após aceite, como recusar/revogar, link das preferências e contato já existente. Ajuste a frase atual que diz que dados são compartilhados “unicamente com parceiros essenciais”, porque os novos fornecedores de métricas opcionais também passam a constar. Atualize a data de revisão. Texto jurídico final precisa da revisão do responsável; não prometa adequação legal absoluta.
2. Na conta GA4: crie propriedade e web stream, copie `G-...`, confira Enhanced Measurement e “Page changes based on browser history events”, desative recursos de publicidade e coleta de dados fornecidos pelo usuário que não foram solicitados; ative opções de redação de dados disponíveis. Não vincule Google Ads nesta entrega.
3. Na conta Clarity: crie projeto, copie Project ID, restrinja acesso administrativo, defina mascaramento **Strict** para começar e confira a opção de cookies/consentimento. Revise gravações de teste antes de cogitar relaxar o mascaramento. Não use Identify API.
4. Confirme que rotas/URLs/títulos permitidos não incluem PII. Se qualquer página institucional passar a receber nome, e-mail, telefone ou query pessoal, tire-a da lista permitida até corrigir a origem.

### Etapa E — Verificação curta, porém decisiva

1. Execute `npm run lint` e `git diff --check`. Se o lint falhar por código prévio, identifique os erros novos separadamente. Não rodar `npm run check`, build, testes E2E ou bateria ampla sem motivo concreto.
2. Em navegador com IDs de teste configurados, abra `/` em sessão limpa. **Antes de escolher**, verifique na aba Network que não há downloads nem `collect` para GA4/Clarity e que não há cookies analíticos. Escolha “Recusar”: recarregue e repita. Escolha “Aceitar”: verifique um único carregamento de cada script, pedidos de coleta e ausência de erro no console.
3. Navegue entre `/` e `/profissionais`; confira no GA4 Realtime/DebugView ou Tag Assistant um `page_view` por visualização, sem duplicação. Confira uma gravação de teste do Clarity com conteúdo adequadamente mascarado. Os painéis podem ter atraso; se ainda não mostrarem dados, registre “pendente de confirmação”.
4. Do estado aceito, abra `/p/algum-slug-real`, `/reserva/algum-token-de-teste`, `/entrar` e `/painel` conforme o acesso disponível. Se não houver slug/token seguro, cubra ao menos as rotas acessíveis e registre a lacuna. Ao entrar nessas rotas por link interno, nova aba, recarga e botão Voltar, confirme ausência de novos pedidos GA4/Clarity e scripts não ativos no novo documento. Se houver coleta, a etapa está reprovada.
5. Revogue o consentimento a partir do rodapé e confirme que a recarga cessa novas coletas e que cookies analíticos próprios são removidos. Confira que login/agendamento continuam funcionando. Repita aceite após revogação para verificar que não há script duplicado.
6. Verifique em tela pequena a legibilidade do aviso e se ele não cobre permanentemente controles essenciais. Basta uma largura móvel representativa e uma desktop.

## Critérios de aceite

- [ ] IDs reais foram fornecidos pelo responsável, configurados no ambiente correto e incorporados em novo build publicado.
- [ ] Sem escolha ou com recusa, nenhum script, pedido ou cookie de GA4/Clarity aparece nas páginas institucionais.
- [ ] Com aceite, os dois serviços carregam uma vez, sem evento de página duplicado.
- [ ] Em `/p/*`, `/reserva/*`, `/painel/*`, `/entrar/*`, `/cadastro/*` e outras rotas fora da lista, não há coleta, inclusive após navegação iniciada em página medida.
- [ ] A preferência pode ser reaberta e revogada; revogação encerra a coleta na sessão atual por recarga e remove cookies analíticos identificados.
- [ ] Política informa os fornecedores e não contém afirmação incompatível sobre compartilhamento.
- [ ] Lint e `git diff --check` passam; fluxos principais continuam operacionais.
- [ ] Evidência de Network e dos painéis foi relatada separadamente da evidência de código local. Nenhuma publicação ou medição em produção é presumida.

## Entrega esperada da IA

Informe arquivos alterados, motivo da arquitetura escolhida para separar rotas, nomes das variáveis necessárias, resultado de lint/diff e resultado exato das verificações no navegador. Separe pendências externas: criação de contas/IDs, configuração das opções nos painéis, revisão da política, deploy e observação de eventos reais. Se algum critério falhar, corrija antes de declarar a integração pronta.

## Fontes oficiais consultadas para este plano

- [Next.js: scripts de terceiros e carregamento por layout](https://nextjs.org/docs/app/guides/scripts)
- [Next.js: Google Analytics, navegação SPA e risco de page_view duplicado](https://nextjs.org/docs/app/guides/third-party-libraries)
- [Google: medição de pageviews](https://developers.google.com/analytics/devguides/collection/ga4/views)
- [Google: consent mode básico e avançado](https://developers.google.com/tag-platform/security/concepts/consent-mode)
- [Google: evitar dados pessoais no Analytics](https://support.google.com/analytics/answer/6366371?hl=en)
- [Microsoft: instalação do Clarity](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-setup)
- [Microsoft: Consent API V2 do Clarity](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2)
- [Microsoft: mascaramento do Clarity](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-masking)
