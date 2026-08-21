# Auditoria contínua do front-end da agendaJá

Este documento é o ponto único de controle das telas, formulários e interações do front-end. Ele deve ser atualizado **antes** de qualquer mudança que dependa de `Arquitetura.md`, das Server Actions ou dos tipos públicos.

## Como usar este documento

Antes de cada grupo de mudanças:

1. Conferir `Planejamento/Arquitetura.md`, todos os arquivos `acoes.ts` consumidos e seus `contratos.ts`.
2. Atualizar os hashes abaixo e revisar a matriz de interações.
3. Criar ou atualizar o teste que descreve o comportamento esperado.
4. Executar `npm run typecheck` antes de editar a interface.
5. Não criar endpoint, Server Action, DTO, parâmetro de formulário, chamada `fetch` interna ou biblioteca de estado.

O ViaCEP é a única integração HTTP direta permitida no navegador. Tema, cópia de Pix e navegação são operações locais.

## Fontes de verdade registradas

Registro inicial em 21/08/2026. Os hashes são SHA-256 e permitem perceber quando o backend mudou durante a refatoração.

| Arquivo | SHA-256 inicial | SHA-256 observado antes do gate final |
| --- | --- | --- |
| `Planejamento/Arquitetura.md` | `e9cd33392a85876092e30b8e179e208cb624145a0ffe6bb7b72c018ba1520ab2` | `e9cd33392a85876092e30b8e179e208cb624145a0ffe6bb7b72c018ba1520ab2` |
| `src/modulos/agenda/acoes.ts` | `e904455750c47c6294c6822a2b3319c2777659acb6fb3a911a2acee28e7c344c` | `e8936b853d11e6517d449da12369fff757273f17641f5f983943cc92038e92e9` |
| `src/modulos/agenda/contratos.ts` | `f80bffba75e032bcdcce3a2e63f7d8824434cb4816a62ac4faf1b534b7ded1aa` | `f80bffba75e032bcdcce3a2e63f7d8824434cb4816a62ac4faf1b534b7ded1aa` |
| `src/modulos/assinaturas/acoes.ts` | `1bff6070b922bef7be219072fcd59a82f74b83f5c0a0a56be4a6331ccd6f7e52` | `05d51f24a45dc3c5bc3ea97ad60ea8213266139f2afc88856be724634b2ba75e` |
| `src/modulos/assinaturas/contratos.ts` | `506510d574cc84e57200ac4407c965bf49c80cc1b946d336bc3703a40c1e1902` | `3a7dec42689ba4a75e841a9cf9ada795dfce580a86155c0a2aaabd85315abf7b` |
| `src/modulos/avaliacoes/acoes.ts` | `508ae8c9ba10837d9089f12dd42bcd0b0d08faafa833050dbb933278d7824ed9` | `2274140f509196e15c8e61f16498f762643dc078df231b96a6d9e5f1999cd584` |
| `src/modulos/avaliacoes/contratos.ts` | `b1dd4aac8a926f1a46fc970d130880ab08363d33173c3df5305e51f92ef5a4a3` | `b1dd4aac8a926f1a46fc970d130880ab08363d33173c3df5305e51f92ef5a4a3` |
| `src/modulos/notificacoes/acoes.ts` | `f5c782c0765e3254fff7a1948ae175aa56669dcb6e5b18e3779e0447dfe21f4e` | `a79018882eba1e12b086d1c91049c82ea9df86e98782e1c2424bf7d80fc22201` |
| `src/modulos/notificacoes/contratos.ts` | `48009f8cb863c088579e80de2ac9fce6779f5d323d0254a279bcd6f1d69f9d52` | `48009f8cb863c088579e80de2ac9fce6779f5d323d0254a279bcd6f1d69f9d52` |
| `src/modulos/perfis/acoes.ts` | `458fb1c2a390eba4c809329c837d3c8d11c37214daaa0fcee4e14e6252f05c2c` | `b3c737a156bf828c07b85776d0b6346e124911ae1801901abfdd2551a3093e51` |
| `src/modulos/perfis/contratos.ts` | `b59c16b9801d6e7e4a20d87e71dc21edcafc9a25a38d2fbd8962454bd2a639e2` | `ea25c4af4036ae73d3d56c292f2d24cffa2cf4034779c1abed94609bf6a55d53` |
| `src/modulos/servicos/acoes.ts` | `20fb6b7093ef66ce93aa572cf60573df84edba81af384324d547a0dc1a17b988` | `eb22db5d11292172f19c3e2130f5240087b5a030bd5dc8f0a0029ec2743c98f3` |
| `src/modulos/servicos/contratos.ts` | `52b7b2350697bf7a9aca5e40241241177be8c3c0fa44537aa9001eaa0ffaad66` | `52b7b2350697bf7a9aca5e40241241177be8c3c0fa44537aa9001eaa0ffaad66` |

> Ao detectar um hash diferente, revisar o diff do arquivo e atualizar primeiro os testes e a matriz. Uma mudança de hash não autoriza alterar o contrato pelo front-end.

Os valores da última coluna registram a conferência de 21/08/2026. Parte das mudanças observadas pertence ao trabalho concorrente do backend e não foi incluída nos commits desta refatoração.

### Conferências durante a refatoração

- Em 21/08/2026, antes da etapa de UX, `Arquitetura.md` e todos os contratos públicos permaneceram iguais aos hashes registrados. O hash de `src/modulos/assinaturas/contratos.ts` acima corrige um erro de transcrição do registro inicial.
- Durante essa etapa, `src/modulos/perfis/acoes.ts` mudou de `458fb1c2a390eba4c809329c837d3c8d11c37214daaa0fcee4e14e6252f05c2c` para `620bad9cf58767179191f33ca2ae1aeb955829e84a04c4ec3b9546061edf5ae6`. O diff concorrente adicionou uma Action de categorias e ampliou os campos internos da busca. Como `Arquitetura.md` mantém o MVP em Tatuagem, Barbearia e Maquiagem e a matriz aprovada permite `buscarDiretorioAction` para o filtro, a interface não passou a depender dessa Action ainda não versionada.
- Antes da etapa final, `src/modulos/agenda/acoes.ts` mudou de `e904455750c47c6294c6822a2b3319c2777659acb6fb3a911a2acee28e7c344c` para `e91f2c9a92871f53c3f0dafb40fc9756a5f4f2dc56ecc47ea21473b13e4c5657`. O diff concorrente moveu implementações para `cicloReserva`, preservando os nomes, inputs e retornos públicos consumidos pelo front-end.
- Na mesma conferência, assinatura foi consolidada novamente como mensal: `src/modulos/assinaturas/contratos.ts` mudou de `506510d574cc84e57200ac4407c965bf49c80cc1b946d336bc3703a40c1e1902` para `3a7dec42689ba4a75e841a9cf9ada795dfce580a86155c0a2aaabd85315abf7b`. A tela passou a mostrar apenas o plano mensal e deixou de enviar `periodicidade`, seguindo `Arquitetura.md` e mantendo compatibilidade com o default da Action atual.

## Matriz interação → Server Action → input → retorno → interface

| Rota/interação | Integração permitida | Input existente | Retorno usado | Estados visuais obrigatórios |
| --- | --- | --- | --- | --- |
| Diretório: busca, cidade, categoria e página | `buscarDiretorioAction` | `BuscarDiretorioInput` | `PaginaPerfisDiretorioDTO` | carregando preservando resultados, vazio, erro com tentar novamente, pronto |
| Perfil público | `obterPerfilPublicoAction` | `{ slug }` | `PerfilPublicoDTO` | carregando, não encontrado/erro, pronto |
| Serviços públicos | `listarServicosPublicosAction` | `{ perfilSlug }` | `ServicoDTO[]` | carregando, vazio, erro, pronto |
| Horários da reserva | `calcularHorariosDisponiveisAction` | `{ perfilSlug, servicoIds, dataLocal }` | `HorarioDisponivelDTO[]` | carregando, nenhum horário, erro por campo/global, pronto; última resposta vence |
| Criar reserva | `criarReservaAction` | `CriarReservaInput` | `ReservaDTO` | enviando, erro por campo/global, sucesso com navegação pelo token |
| Consultar reserva pública | `obterReservaPublicaAction` | `{ tokenReserva }` | `ReservaDTO` | carregando, erro, pronto; nova consulta ao expirar Pix |
| Informar pagamento externo | `informarPagamentoAction` | `{ tokenReserva }` | `ReservaDTO` | pendente, erro, sucesso; nunca afirmar confirmação bancária |
| Cancelar ou remarcar | `solicitarAlteracaoReservaAction` | `SolicitarAlteracaoReservaInput` | `ReservaDTO` | pendente, erro por campo/global, sucesso |
| Decidir reserva | `decidirReservaAction` | `DecidirReservaInput` | `ReservaDTO` | confirmação, pendente, erro, sucesso |
| Decidir alteração | `decidirSolicitacaoAlteracaoAction` | `DecidirSolicitacaoAlteracaoInput` | `ReservaDTO` | mostrar tipo, motivo e novo horário; pendente, erro, sucesso |
| Registrar conclusão ou falta | `registrarResultadoAtendimentoAction` | `RegistrarResultadoAtendimentoInput` | `ReservaDTO` | indisponível antes do início com motivo; confirmação, pendente, erro, sucesso |
| Agenda do profissional | `listarMinhaAgendaAction` | `ListarAgendaInput` | `ResumoAgendaDTO` | carregando, vazio, erro, pronto |
| Grade semanal | `obterMinhaGradeSemanalAction`, `salvarGradeSemanalAction` | nenhum / `SalvarGradeSemanalInput` | `GradeSemanalDTO` | carregando, erros por linha, somente leitura, salvando, sucesso |
| Bloqueios | `listarMeusBloqueiosAgendaAction`, `criarBloqueioAgendaAction`, `removerBloqueioAgendaAction` | inputs existentes de bloqueio | `BloqueioAgendaDTO[]` / `BloqueioAgendaDTO` | carregando, vazio, erro, somente leitura, confirmação em Dialog |
| Atalho de WhatsApp | `obterAtalhoWhatsappAction` | `ObterAtalhoWhatsappInput` | `AtalhoWhatsappDTO` | janela aberta no clique, pendente, erro e fallback na aba atual |
| Perfil profissional | `obterMeuPerfilProfissionalAction`, `salvarPerfilProfissionalAction` | nenhum / `SalvarPerfilProfissionalInput` | `PerfilProfissionalDTO` | sem perfil, erro bloqueante, erros por campo, somente leitura, salvando, sucesso |
| CEP | ViaCEP | CEP normalizado | endereço validado | consultando, inválido, não encontrado, timeout/cancelado, pronto |
| Serviços | `listarMeusServicosAction`, `salvarServicoAction`, `alterarStatusServicoAction` | inputs existentes | `ServicoDTO[]` / `ServicoDTO` | pendência por serviço, erros por campo, somente leitura, não salvo ao fechar |
| Assinatura | `obterMinhaAssinaturaAction`, `iniciarCheckoutAssinaturaAction`, `abrirPortalAssinaturaAction` | inputs existentes | `AssinaturaDTO` / `RedirecionamentoStripeDTO` | cinco estados, erro bloqueante, pendente, sucesso/redirecionamento |
| Avaliação | `enviarAvaliacaoAction`, `denunciarAvaliacaoAction` | inputs existentes | DTOs existentes | permitido/indisponível, pendente, erro, sucesso |
| Tema, copiar Pix e navegação | operação local | nenhum contrato remoto | estado local | foco, sucesso anunciado e persistência quando aplicável |

## Matriz de estados de Reserva

| Estado | Cliente | Profissional | Cobertura |
| --- | --- | --- | --- |
| `AGUARDANDO_PAGAMENTO` | copiar cobrança, informar pagamento, cancelar | WhatsApp | badge, faixa e comandos |
| `AGUARDANDO_CONFIRMACAO` | WhatsApp, cancelar | confirmar, recusar, WhatsApp | badge, faixa e comandos |
| `CONFIRMADA` | cancelar, remarcar, WhatsApp | concluir, falta, WhatsApp | resultado bloqueado antes do início |
| `ALTERACAO_SOLICITADA` | WhatsApp | aprovar, recusar, WhatsApp | tipo, motivo e novo horário visíveis |
| `RECUSADA` | escolher outro horário | nenhum comando de mudança | estado final |
| `CANCELADA` | fazer nova reserva | nenhum comando de mudança | estado final |
| `EXPIRADA` | escolher outro horário | nenhum comando de mudança | estado final |
| `CONCLUIDA` | avaliar quando permitido | nenhum comando de mudança | estado final |
| `NAO_COMPARECEU` | WhatsApp | nenhum comando de mudança | estado final |

## Matriz de estados de Assinatura

| Estado | Representação esperada |
| --- | --- |
| `TESTE_ATIVO` | dias restantes e ações disponíveis |
| `ATIVA` | assinatura ativa e acesso ao portal |
| `PAGAMENTO_ATRASADO` | alerta claro e alteração do SaaS em somente leitura |
| `CANCELAMENTO_AGENDADO` | data de término e acesso ao portal |
| `INATIVA` | somente leitura e chamada para contratar plano |

## Registro de problemas

| ID | Gravidade | Rota | Reprodução | Estado atual | Correção esperada | Teste | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FE-001 | crítica | reserva e agenda | usar navegador/servidor em fuso diferente do profissional | datas podem mudar de dia/semana | calendário único recebe `fusoHorario` e `agora` | Vitest: 7 casos de fuso/virada | validado |
| FE-002 | crítica | `/painel/agenda` | abrir reserva confirmada antes do início | concluir/falta aparecem habilitados | comandos derivados do DTO, público, permissões, relógio e somente leitura | Vitest: 21 casos de apresentação | validado |
| FE-003 | crítica | `/reserva/[token]` | aguardar contagem Pix zerar | DTO e botões ficam antigos | consultar novamente a reserva | Playwright/componente | em correção — implementação concluída; falta um token Pix controlado no E2E |
| FE-004 | alta | reserva e agenda | clicar no WhatsApp e aguardar a Action | popup pode ser bloqueado | abrir janela no clique e preencher após retorno | Playwright | em correção — implementação concluída; falta sessão/dado controlado no E2E |
| FE-005 | crítica | painel | simular erro de perfil/assinatura | algumas páginas habilitam alterações ou usam fallback | contexto `ERRO`, `SEM_PERFIL`, `PRONTO`; erro bloqueia | Vitest + componente | validado |
| FE-006 | alta | `/profissionais` | trocar filtros enquanto a busca anterior demora | resposta antiga pode vencer | última resposta vence, retry e URL sincronizada | Vitest + Playwright | validado |
| FE-007 | alta | `/painel/perfil` | ViaCEP lento ou JSON inválido | resposta atrasada pode sobrescrever endereço | timeout, cancelamento e validação | Vitest | validado |
| FE-008 | alta | `/painel/servicos` | alternar um serviço | todos os controles ficam pendentes | pendência por serviço e erros por campo | componente | validado |
| FE-009 | alta | `/painel/agenda` | deixar hora vazia ou remover linha | `NaN`/chaves instáveis/erro global | chaves estáveis e erros por linha | componente | validado |
| FE-010 | alta | `/painel/agenda` | criar/remover bloqueio fora do fuso local | horário deslocado e `window.confirm` | fuso profissional, lista ordenada e Dialog | componente | validado |
| FE-011 | média | painel móvel | abrir em 320 px | seis destinos competem por largura | exatamente cinco destinos principais | Playwright visual | em correção — teste unitário passou; falta sessão autenticada no navegador |
| FE-012 | alta | todas | navegar por teclado e enviar formulário inválido | foco global oculto e erros pouco associados | foco visível, ARIA e foco no primeiro erro | axe + Playwright | em correção — axe passou na landing e no diretório; painel aguarda sessão Clerk de teste |
| FE-013 | crítica | landing/plano/integrações | ler promessas comerciais | copy afirma automação fora do MVP | cobrança externa/manual e integrações opcionais | E2E de copy | validado |
| FE-014 | média | rotas públicas dinâmicas | navegar em conexão lenta ou causar erro inesperado | faltam estados próprios | `loading.tsx` e `error.tsx` úteis | Playwright | validado — diretório, perfil e início da reserva passaram no build limpo |
| FE-015 | média | todas | comparar bundles antes/depois | medição registrada por rota | orçamento por rota e variação máxima de 10% | script de medição | validado — todas as rotas reduziram entre 23,6% e 31,4% em JS bruto |
| FE-016 | alta | E2E | executar suíte atual | teste dependia da landing anterior | usar elementos semânticos e copy vigente | Playwright público: 13/13 | validado |

Status aceitos: `aberto`, `em correção`, `validado` e `bloqueado`, sempre com motivo quando bloqueado.

## Checklist de revisão por rota

### Responsividade

- [ ] 320 px sem rolagem horizontal e com alvos de toque de 44 px.
- [ ] 390 px sem rolagem horizontal e com ação principal evidente.
- [ ] 768 px com agenda em lista diária e formulários sem colunas apertadas.
- [ ] 1024 px sem corte de dialogs, menus ou filtros.
- [ ] 1440 px com largura de leitura controlada; agenda em sete colunas apenas a partir de `xl`.
- [ ] Filtros, página e aba relevante persistem na URL.

### Acessibilidade

- [ ] Foco global visível e ordem de teclado lógica.
- [ ] Todo campo tem `label`; ajuda/erro usa `aria-describedby`.
- [ ] Campo inválido usa `aria-invalid` e o primeiro erro recebe foco.
- [ ] Mudanças assíncronas importantes usam `aria-live`.
- [ ] Seleções usam `aria-pressed` ou controle nativo equivalente.
- [ ] Ícones decorativos usam `aria-hidden="true"`.
- [ ] Botões apenas com ícone possuem nome acessível.
- [ ] Marca possui um único nome acessível e `translate="no"`.
- [ ] Nenhuma violação séria/crítica no axe e nenhum erro inesperado no console.

### Tema e identidade

- [ ] Nome exibido exatamente como `agendaJá`.
- [ ] Claro: azul-marinho e branco.
- [ ] Escuro: preto e bege.
- [ ] Archivo nos títulos e Source Sans 3 no corpo.
- [ ] Estados continuam compreensíveis sem depender só de cor.
- [ ] `prefers-reduced-motion` respeitado; sem `transition-all` nos arquivos tocados.

### Desempenho

- [x] Registrar JavaScript por rota antes e depois.
- [x] Nenhuma rota cresce mais de 10% sem justificativa documentada.
- [x] Integrações indisponíveis não entram no bundle inicial.
- [x] Reservas por dia são agrupadas uma vez por render.
- [x] `usePathname` é calculado uma vez na navegação.
- [x] Cada `router.refresh()` possui justificativa; usar DTO retornado quando suficiente.
- [x] Medir logo e imagem principal antes de reencodar.

## Registro de desempenho

O script `scripts/medir-javascript-por-rota.mjs` lê os arquivos emitidos por um build de produção e soma, por página, cada chunk JavaScript uma única vez. Os valores em gzip são uma estimativa local; o navegador pode reaproveitar chunks compartilhados entre navegações.

### Medição inicial

Chunks emitidos pela compilação de produção do commit `65760f5`, no Node `24.19.0`, antes da troca dos imports do Radix UI:

| Rota | JS bruto | JS gzip |
| --- | ---: | ---: |
| `/` | 1187,2 kB | 318,3 kB |
| `/profissionais` | 1205,1 kB | 324,5 kB |
| `/p/[slug]` | 1187,2 kB | 318,3 kB |
| `/reserva/[token]` | 1202,3 kB | 323,7 kB |
| `/painel` | 1200,3 kB | 323,2 kB |
| `/painel/agenda` | 1253,6 kB | 339,4 kB |
| `/painel/assinatura` | 1216,6 kB | 328,2 kB |
| `/painel/integracoes` | 1200,3 kB | 323,2 kB |
| `/painel/perfil` | 1235,2 kB | 333,3 kB |
| `/painel/servicos` | 1228,1 kB | 331,3 kB |

O maior chunk compartilhado tinha `369.693` bytes brutos (`78.203` bytes gzip). A inspeção do manifesto mostrou que ele continha todos os módulos do Radix UI porque nove componentes importavam o pacote pela raiz. A correção usa os subcaminhos já exportados pelo mesmo pacote, sem trocar biblioteca ou interface dos componentes.

### Decisões conferidas

- Integrações indisponíveis: a página não importa Actions ou componentes do Google; WhatsApp é apenas uma configuração opcional no MVP.
- Agenda: `reservasPorDia` é criado uma vez por render com `useMemo`.
- Navegação: existe uma única chamada de `usePathname` no componente do painel.
- `router.refresh()` do perfil foi mantido porque a criação inicial muda o contexto, permissões e navegação do painel.
- `router.refresh()` de serviços foi mantido porque o primeiro serviço ativo muda as pendências do perfil e outros dados renderizados no servidor.
- Logo: `280.770` bytes, JPEG de `1024 × 1024`, atualmente servido por `next/image`.
- Imagem principal: `662.302` bytes, JPEG de `1376 × 768`, atualmente servida por `next/image`.
- As imagens não foram reencodadas: a otimização dinâmica do Next já entrega tamanhos adequados ao viewport, e trocar os originais sem medir tráfego real criaria uma mudança visual desnecessária.

### Medição após a otimização

Chunks emitidos pela compilação de produção da quinta etapa, antes do ajuste que alterou apenas o teste visual e este documento, também no Node `24.19.0`:

| Rota | JS bruto | JS gzip | Variação bruta |
| --- | ---: | ---: | ---: |
| `/` | 815,6 kB | 241,0 kB | −31,3% |
| `/profissionais` | 842,7 kB | 250,2 kB | −30,1% |
| `/p/[slug]` | 825,1 kB | 244,0 kB | −30,5% |
| `/reserva/[token]` | 836,1 kB | 248,6 kB | −30,5% |
| `/painel` | 823,6 kB | 244,2 kB | −31,4% |
| `/painel/agenda` | 957,8 kB | 283,4 kB | −23,6% |
| `/painel/assinatura` | 838,4 kB | 248,7 kB | −31,1% |
| `/painel/integracoes` | 823,6 kB | 244,2 kB | −31,4% |
| `/painel/perfil` | 860,9 kB | 256,1 kB | −30,3% |
| `/painel/servicos` | 864,8 kB | 256,6 kB | −29,6% |

Nenhuma rota cresceu. A agenda reduziu menos porque possui mais código específico; mesmo assim, caiu `295,8 kB` brutos.

### Conferência manual antes do lançamento

- [ ] Comparar o plano `MENSAL` (`3990` centavos) com o preço exibido no painel da Stripe.
- [ ] Confirmar que `STRIPE_PLANO_MENSAL_PRICE_ID` aponta para o valor correto no ambiente de produção.
- [ ] Fazer um checkout mensal de teste e confirmar que o webhook atualiza o estado mostrado no painel.

## Gate de entrega

Executar no Node 24 definido em `package.json`:

```text
git diff --check
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

Também registrar a matriz visual em 320, 390, 768, 1024 e 1440 px, com snapshots principais em 390 e 1440 px nos temas claro e escuro. O E2E autenticado depende de uma pessoa Clerk e de um banco exclusivos de teste; nunca usar dados reais.

### Resultado do gate em 21/08/2026

O gate foi executado em checkout limpo, usando Node `24.19.0`, sem incorporar as alterações concorrentes do backend:

- `git diff --check`: passou.
- `npm run lint`: passou.
- `npm run typecheck`: passou.
- `npm run test`: 23 arquivos e 100 testes passaram.
- `npm run build`: passou com todas as rotas geradas.
- Playwright público: 13 de 13 testes passaram contra o build de produção.
- Responsividade pública: landing e diretório sem rolagem horizontal em 320, 390, 768, 1024 e 1440 px.
- Acessibilidade pública: nenhuma violação séria/crítica do axe e nenhum erro inesperado no console na landing e no diretório.
- Regressão visual: quatro snapshots passaram em 390 e 1440 px, nos temas claro e escuro.
- Fluxo público: diretório → perfil → serviço → início da escolha de horário passou usando os dados exclusivos do ambiente local.

O E2E autenticado continua pendente porque ainda não existe uma sessão Clerk exclusiva de teste (`storageState`) nem um banco isolado preparado para esses cenários. Perfil, serviços, agenda, modo somente leitura e assinatura possuem cobertura unitária/de componente, mas não devem ser marcados como validados no navegador até essa infraestrutura existir. O arquivo `src/proxy.ts` permaneceu fora da refatoração, conforme definido.
