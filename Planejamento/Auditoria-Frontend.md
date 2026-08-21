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

| Arquivo | SHA-256 inicial |
| --- | --- |
| `Planejamento/Arquitetura.md` | `e9cd33392a85876092e30b8e179e208cb624145a0ffe6bb7b72c018ba1520ab2` |
| `src/modulos/agenda/acoes.ts` | `e904455750c47c6294c6822a2b3319c2777659acb6fb3a911a2acee28e7c344c` |
| `src/modulos/agenda/contratos.ts` | `f80bffba75e032bcdcce3a2e63f7d8824434cb4816a62ac4faf1b534b7ded1aa` |
| `src/modulos/assinaturas/acoes.ts` | `1bff6070b922bef7be219072fcd59a82f74b83f5c0a0a56be4a6331ccd6f7e52` |
| `src/modulos/assinaturas/contratos.ts` | `506510d574cc84e57200ac4407c965bf49c80cc1b946d336bc3703a40c1e1902` |
| `src/modulos/avaliacoes/acoes.ts` | `508ae8c9ba10837d9089f12dd42bcd0b0d08faafa833050dbb933278d7824ed9` |
| `src/modulos/avaliacoes/contratos.ts` | `b1dd4aac8a926f1a46fc970d130880ab08363d33173c3df5305e51f92ef5a4a3` |
| `src/modulos/notificacoes/acoes.ts` | `f5c782c0765e3254fff7a1948ae175aa56669dcb6e5b18e3779e0447dfe21f4e` |
| `src/modulos/notificacoes/contratos.ts` | `48009f8cb863c088579e80de2ac9fce6779f5d323d0254a279bcd6f1d69f9d52` |
| `src/modulos/perfis/acoes.ts` | `458fb1c2a390eba4c809329c837d3c8d11c37214daaa0fcee4e14e6252f05c2c` |
| `src/modulos/perfis/contratos.ts` | `b59c16b9801d6e7e4a20d87e71dc21edcafc9a25a38d2fbd8962454bd2a639e2` |
| `src/modulos/servicos/acoes.ts` | `20fb6b7093ef66ce93aa572cf60573df84edba81af384324d547a0dc1a17b988` |
| `src/modulos/servicos/contratos.ts` | `52b7b2350697bf7a9aca5e40241241177be8c3c0fa44537aa9001eaa0ffaad66` |

> Ao detectar um hash diferente, revisar o diff do arquivo e atualizar primeiro os testes e a matriz. Uma mudança de hash não autoriza alterar o contrato pelo front-end.

### Conferências durante a refatoração

- Em 21/08/2026, antes da etapa de UX, `Arquitetura.md` e todos os contratos públicos permaneceram iguais aos hashes registrados. O hash de `src/modulos/assinaturas/contratos.ts` acima corrige um erro de transcrição do registro inicial.
- Durante essa etapa, `src/modulos/perfis/acoes.ts` mudou de `458fb1c2a390eba4c809329c837d3c8d11c37214daaa0fcee4e14e6252f05c2c` para `620bad9cf58767179191f33ca2ae1aeb955829e84a04c4ec3b9546061edf5ae6`. O diff concorrente adicionou categorias dinâmicas e ampliou os campos da busca, mas preservou `BuscarDiretorioInput`, `SalvarPerfilProfissionalInput` e os retornos já consumidos. O front-end foi novamente validado com `typecheck` sem editar a Action.

## Matriz interação → Server Action → input → retorno → interface

| Rota/interação | Integração permitida | Input existente | Retorno usado | Estados visuais obrigatórios |
| --- | --- | --- | --- | --- |
| Diretório: busca, cidade, categoria e página | `buscarDiretorioAction` | `BuscarDiretorioInput` | `PaginaPerfisDiretorioDTO` | carregando preservando resultados, vazio, erro com tentar novamente, pronto |
| Diretório: categorias | `obterCategoriasDiretorioAction` | nenhum | `ItemCategoriaDTO[]` | lista compacta ou indisponível sem bloquear a busca |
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
| FE-003 | crítica | `/reserva/[token]` | aguardar contagem Pix zerar | DTO e botões ficam antigos | consultar novamente a reserva | Playwright/componente | em correção |
| FE-004 | alta | reserva e agenda | clicar no WhatsApp e aguardar a Action | popup pode ser bloqueado | abrir janela no clique e preencher após retorno | Playwright | em correção |
| FE-005 | crítica | painel | simular erro de perfil/assinatura | algumas páginas habilitam alterações ou usam fallback | contexto `ERRO`, `SEM_PERFIL`, `PRONTO`; erro bloqueia | Vitest + componente | validado |
| FE-006 | alta | `/profissionais` | trocar filtros enquanto a busca anterior demora | resposta antiga pode vencer | última resposta vence, retry e URL sincronizada | Vitest + Playwright | validado |
| FE-007 | alta | `/painel/perfil` | ViaCEP lento ou JSON inválido | resposta atrasada pode sobrescrever endereço | timeout, cancelamento e validação | Vitest | validado |
| FE-008 | alta | `/painel/servicos` | alternar um serviço | todos os controles ficam pendentes | pendência por serviço e erros por campo | componente | validado |
| FE-009 | alta | `/painel/agenda` | deixar hora vazia ou remover linha | `NaN`/chaves instáveis/erro global | chaves estáveis e erros por linha | componente | validado |
| FE-010 | alta | `/painel/agenda` | criar/remover bloqueio fora do fuso local | horário deslocado e `window.confirm` | fuso profissional, lista ordenada e Dialog | componente | validado |
| FE-011 | média | painel móvel | abrir em 320 px | seis destinos competem por largura | exatamente cinco destinos principais | Playwright visual | em correção — teste unitário passou; falta sessão autenticada no navegador |
| FE-012 | alta | todas | navegar por teclado e enviar formulário inválido | foco global oculto e erros pouco associados | foco visível, ARIA e foco no primeiro erro | axe + Playwright | em correção — revisão estática, lint e componentes passaram |
| FE-013 | crítica | landing/plano/integrações | ler promessas comerciais | copy afirma automação fora do MVP | cobrança externa/manual e integrações opcionais | E2E de copy | validado |
| FE-014 | média | rotas públicas dinâmicas | navegar em conexão lenta ou causar erro inesperado | faltam estados próprios | `loading.tsx` e `error.tsx` úteis | Playwright | em correção — arquivos adicionados e build aprovado |
| FE-015 | média | todas | comparar bundles antes/depois | medição ainda não registrada | orçamento por rota e variação máxima de 10% | script de medição | aberto |
| FE-016 | alta | E2E | executar suíte atual | teste dependia da landing anterior | usar elementos semânticos e copy vigente | Playwright: 2/2 | validado |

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

- [ ] Registrar JavaScript por rota antes e depois.
- [ ] Nenhuma rota cresce mais de 10% sem justificativa documentada.
- [ ] Integrações indisponíveis não entram no bundle inicial.
- [ ] Reservas por dia são agrupadas uma vez por render.
- [ ] `usePathname` é calculado uma vez na navegação.
- [ ] Cada `router.refresh()` possui justificativa; usar DTO retornado quando suficiente.
- [ ] Medir logo e imagem principal antes de reencodar.

### Conferência manual antes do lançamento

- [ ] Comparar `MENSAL` (`3990` centavos), `TRIMESTRAL` (`10990` centavos) e `ANUAL` (`39900` centavos) com os preços exibidos no painel da Stripe.
- [ ] Confirmar que cada `STRIPE_PLANO_*_PRICE_ID` aponta para a periodicidade e o valor corretos no ambiente de produção.
- [ ] Fazer um checkout de teste de cada periodicidade e confirmar que o webhook atualiza o estado mostrado no painel.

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
