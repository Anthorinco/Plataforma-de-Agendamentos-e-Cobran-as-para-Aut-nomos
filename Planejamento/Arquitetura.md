# Arquitetura técnica do SaaS Agendamentos

## 1. Objetivo e limites

O produto será um MVP comercial brasileiro para profissionais individuais de Tatuagem, Barbearia ou Maquiagem. A aplicação reduzirá o trabalho manual de organizar horários e ajudará a registrar cobranças feitas diretamente entre profissional e cliente.

A solução será um **monólito modular Next.js com App Router**. Interface, Server Actions, regras de negócio e acesso ao PostgreSQL ficarão no mesmo projeto. O Prisma será o único meio de acesso ao banco pela aplicação.

Este documento define contratos e regras arquiteturais. Os blocos TypeScript abaixo são apenas especificações de tipos e assinaturas; não são implementações.

## 2. Estratégia de comunicação

### 2.1 Fluxo padrão

```text
Componente React
  -> Server Action do módulo
  -> regra do módulo
  -> Prisma
  -> ResultadoAction serializável
  -> atualização da interface
```

- Operações iniciadas por formulários ou botões usarão **Server Actions**.
- Server Components poderão chamar funções de consulta do módulo diretamente durante a renderização.
- Nenhum componente acessará o Prisma diretamente.
- Nenhuma Server Action retornará modelos gerados pelo Prisma. Somente DTOs serializáveis cruzarão a separação entre servidor e interface.
- Datas e horários completos serão enviados como texto ISO 8601 em UTC. Valores monetários serão inteiros em centavos.
- A identidade do profissional será obtida da sessão do Clerk no servidor; a interface nunca enviará `clerkUsuarioId`.
- Toda alteração que depender do estado atual da reserva será executada em transação e validará novamente permissões, assinatura e conflito de horário.
- Depois de uma alteração bem-sucedida, a Action invalidará apenas as páginas ou consultas afetadas.

### 2.2 Local exato dos arquivos

```text
src/
├── app/                              # Rotas, páginas e layouts
├── compartilhado/
│   ├── contratos-action.ts           # ResultadoAction e erros comuns
│   └── prisma.ts                     # Instância única do Prisma
└── modulos/
    └── [modulo]/
        ├── acoes.ts                  # Server Actions; contém "use server"
        ├── contratos.ts              # Input DTOs, Output DTOs e enums públicos
        ├── consultas.ts              # Leituras usadas por Server Components
        ├── regras.ts                 # Regras puras do domínio
        └── componentes/              # Componentes visuais exclusivos do módulo
```

O caminho obrigatório de uma Action será:

```text
@/modulos/[modulo]/acoes.ts
```

Exemplos:

```text
@/modulos/agenda/acoes.ts
@/modulos/servicos/acoes.ts
@/modulos/perfis/acoes.ts
```

Somente `acoes.ts` terá a diretiva `"use server"`. Tipos compartilhados serão importados de `contratos.ts`; o arquivo de Actions não será reexportado por um `index.ts` usado por Client Components.

### 2.3 Exceções ao uso de Server Actions

Chamadas feitas por sistemas externos não são Server Actions:

| Entrada externa | Implementação futura | Motivo |
| --- | --- | --- |
| Eventos do Clerk | `src/app/api/webhooks/clerk/route.ts` | O Clerk chama uma URL HTTP. |
| Eventos do Stripe | `src/app/api/webhooks/stripe/route.ts` | O Stripe chama uma URL HTTP assinada. |
| Lembretes diários | `src/app/api/cron/lembretes/route.ts` | A Vercel executa uma tarefa HTTP agendada. |

Esses Route Handlers usarão as mesmas regras internas dos módulos. Eles não duplicarão regras dentro da rota.

## 3. Contratos compartilhados

Arquivo previsto: `src/compartilhado/contratos-action.ts`.

```ts
export type DataHoraISO = string; // ISO 8601 UTC, por exemplo 2026-08-13T14:00:00.000Z
export type DataLocalISO = string; // AAAA-MM-DD no fuso do profissional
export type DinheiroCentavos = number; // inteiro maior ou igual a zero

export type CodigoErroAction =
  | "DADOS_INVALIDOS"
  | "NAO_AUTENTICADO"
  | "NAO_AUTORIZADO"
  | "NAO_ENCONTRADO"
  | "CONFLITO"
  | "ESTADO_INVALIDO"
  | "ASSINATURA_INATIVA"
  | "LIMITE_EXCEDIDO"
  | "INTEGRACAO_INDISPONIVEL"
  | "ERRO_INTERNO";

export type ErroCampoDTO = Readonly<{
  campo: string;
  mensagens: readonly string[];
}>;

export type ErroActionDTO = Readonly<{
  codigo: CodigoErroAction;
  mensagem: string;
  campos: readonly ErroCampoDTO[];
}>;

export type ResultadoAction<T> =
  | Readonly<{ sucesso: true; dados: T }>
  | Readonly<{ sucesso: false; erro: ErroActionDTO }>;

export type PaginacaoInput = Readonly<{
  pagina: number;
  itensPorPagina: number;
}>;

export type PaginaDTO<T> = Readonly<{
  itens: readonly T[];
  pagina: number;
  itensPorPagina: number;
  totalItens: number;
  totalPaginas: number;
}>;
```

Regras comuns:

- `ResultadoAction` será o único formato de retorno público das Actions.
- Erros previstos de validação ou negócio não serão lançados para a interface; serão retornados em `sucesso: false`.
- Mensagens internas, consultas SQL e detalhes de fornecedores não aparecerão em `ErroActionDTO`.
- Paginação começa em `1`, com no máximo `50` itens por página.

## 4. Assinaturas das Actions por módulo

### 4.1 Módulo `perfis`

Responsabilidade: perfil profissional, categoria, diretório e página pública.

Arquivo das Actions: `@/modulos/perfis/acoes.ts`.

```ts
export type CategoriaProfissional =
  | "TATUAGEM"
  | "BARBEARIA"
  | "MAQUIAGEM";

export type SalvarPerfilProfissionalInput = Readonly<{
  slug: string;
  nomePublico: string;
  categoria: CategoriaProfissional;
  biografia: string | null;
  telefoneWhatsapp: string;
  instagram: string | null;
  enderecoCompleto: string | null;
  instrucoesCobrancaExterna: string | null;
  cidade: string;
  estado: string;
  fusoHorario: string;
  antecedenciaMinimaMinutos: number;
  janelaAgendamentoDias: number;
}>;

export type PendenciaPerfil =
  | "NOME_PUBLICO"
  | "CATEGORIA"
  | "WHATSAPP"
  | "CIDADE"
  | "ESTADO"
  | "INSTRUCOES_COBRANCA"
  | "SERVICO_ATIVO"
  | "JANELA_ATENDIMENTO"
  | "ASSINATURA";

export type PerfilProfissionalDTO = Readonly<{
  id: string;
  slug: string;
  nomePublico: string;
  categoria: CategoriaProfissional;
  biografia: string | null;
  fotoUrl: string | null;
  telefoneWhatsapp: string;
  instagram: string | null;
  enderecoCompleto: string | null;
  instrucoesCobrancaExterna: string | null;
  cidade: string;
  estado: string;
  fusoHorario: string;
  antecedenciaMinimaMinutos: number;
  janelaAgendamentoDias: number;
  visivelNoDiretorio: boolean;
  pendencias: readonly PendenciaPerfil[];
}>;

export type BuscarDiretorioInput = Readonly<{
  categoria: CategoriaProfissional | null;
  cidade: string | null;
  busca: string | null;
  paginacao: PaginacaoInput;
}>;

export type PerfilDiretorioDTO = Readonly<{
  slug: string;
  nomePublico: string;
  categoria: CategoriaProfissional;
  fotoUrl: string | null;
  cidade: string;
  estado: string;
  mediaAvaliacoes: number | null;
  quantidadeAvaliacoes: number;
}>;

export type ObterPerfilPublicoInput = Readonly<{
  slug: string;
}>;

export type PerfilPublicoDTO = Readonly<{
  slug: string;
  nomePublico: string;
  categoria: CategoriaProfissional;
  biografia: string | null;
  fotoUrl: string | null;
  telefoneWhatsapp: string;
  instagram: string | null;
  enderecoCompleto: string | null;
  cidade: string;
  estado: string;
  fusoHorario: string;
}>;

export declare function salvarPerfilProfissionalAction(
  input: SalvarPerfilProfissionalInput,
): Promise<ResultadoAction<PerfilProfissionalDTO>>;

export declare function obterMeuPerfilProfissionalAction(): Promise<
  ResultadoAction<PerfilProfissionalDTO | null>
>;

export declare function buscarDiretorioAction(
  input: BuscarDiretorioInput,
): Promise<ResultadoAction<PaginaDTO<PerfilDiretorioDTO>>>;

export declare function obterPerfilPublicoAction(
  input: ObterPerfilPublicoInput,
): Promise<ResultadoAction<PerfilPublicoDTO>>;
```

Regras:

- O perfil aparece automaticamente no diretório somente quando não tem pendências e o teste ou a assinatura está ativo.
- `salvarPerfilProfissionalAction` exige autenticação e sempre altera apenas o perfil ligado à sessão atual.
- Foto e identidade vêm do Clerk; a Action não recebe nem grava URLs arbitrárias de foto.
- `INSTRUCOES_COBRANCA` será uma pendência somente quando existir serviço ativo com sinal ou pagamento integral antecipado.

### 4.2 Módulo `servicos`

Responsabilidade: catálogo, duração, intervalo, preço, local e cobrança externa.

Arquivo das Actions: `@/modulos/servicos/acoes.ts`.

```ts
export type RegraCobranca =
  | "PRESENCIAL"
  | "SINAL"
  | "INTEGRAL_ANTECIPADO";

export type TipoLocal =
  | "ENDERECO_FIXO"
  | "DOMICILIO_CLIENTE"
  | "LOCAL_COMBINADO";

export type SalvarServicoInput = Readonly<{
  servicoId: string | null;
  nome: string;
  descricao: string | null;
  duracaoMinutos: number;
  intervaloAposMinutos: number;
  precoCentavos: DinheiroCentavos;
  regraCobranca: RegraCobranca;
  valorSinalCentavos: DinheiroCentavos | null;
  tipoLocal: TipoLocal;
}>;

export type AlterarStatusServicoInput = Readonly<{
  servicoId: string;
  ativo: boolean;
}>;

export type ListarServicosPublicosInput = Readonly<{
  perfilSlug: string;
}>;

export type ServicoDTO = Readonly<{
  id: string;
  nome: string;
  descricao: string | null;
  duracaoMinutos: number;
  intervaloAposMinutos: number;
  precoCentavos: DinheiroCentavos;
  regraCobranca: RegraCobranca;
  valorSinalCentavos: DinheiroCentavos | null;
  tipoLocal: TipoLocal;
  ativo: boolean;
}>;

export declare function salvarServicoAction(
  input: SalvarServicoInput,
): Promise<ResultadoAction<ServicoDTO>>;

export declare function alterarStatusServicoAction(
  input: AlterarStatusServicoInput,
): Promise<ResultadoAction<ServicoDTO>>;

export declare function listarMeusServicosAction(): Promise<
  ResultadoAction<readonly ServicoDTO[]>
>;

export declare function listarServicosPublicosAction(
  input: ListarServicosPublicosInput,
): Promise<ResultadoAction<readonly ServicoDTO[]>>;
```

Regras:

- `servicoId: null` cria; um identificador existente edita.
- Serviços não serão apagados fisicamente, pois reservas futuras precisarão preservar o histórico. A interface usa `alterarStatusServicoAction` para arquivar ou reativar.
- O sinal deve ser maior que zero e não pode ultrapassar o preço.
- Ao combinar serviços, todos devem ter o mesmo `tipoLocal`.
- `listarServicosPublicosAction` retorna somente serviços ativos de um perfil visível no diretório.

### 4.3 Módulo `agenda`

Responsabilidade: grade semanal, bloqueios, disponibilidade, reservas, alterações e visão financeira estimada.

Arquivo das Actions: `@/modulos/agenda/acoes.ts`.

```ts
export type DiaDaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type EstadoReserva =
  | "AGUARDANDO_PAGAMENTO"
  | "AGUARDANDO_CONFIRMACAO"
  | "CONFIRMADA"
  | "ALTERACAO_SOLICITADA"
  | "RECUSADA"
  | "CANCELADA"
  | "EXPIRADA"
  | "CONCLUIDA"
  | "NAO_COMPARECEU";

export type JanelaAtendimentoInput = Readonly<{
  diaDaSemana: DiaDaSemana;
  inicioMinutos: number;
  fimMinutos: number;
}>;

export type SalvarGradeSemanalInput = Readonly<{
  janelas: readonly JanelaAtendimentoInput[];
}>;

export type GradeSemanalDTO = Readonly<{
  janelas: readonly (JanelaAtendimentoInput & { id: string })[];
}>;

export type ListarBloqueiosAgendaInput = Readonly<{
  inicio: DataHoraISO;
  fim: DataHoraISO;
}>;

export type CriarBloqueioAgendaInput = Readonly<{
  inicio: DataHoraISO;
  fim: DataHoraISO;
  motivo: string | null;
}>;

export type RemoverBloqueioAgendaInput = Readonly<{
  bloqueioId: string;
}>;

export type BloqueioAgendaDTO = Readonly<{
  id: string;
  inicio: DataHoraISO;
  fim: DataHoraISO;
  motivo: string | null;
}>;

export type CalcularHorariosDisponiveisInput = Readonly<{
  perfilSlug: string;
  servicoIds: readonly string[];
  dataLocal: DataLocalISO;
}>;

export type HorarioDisponivelDTO = Readonly<{
  inicio: DataHoraISO;
  fim: DataHoraISO;
  duracaoTotalMinutos: number;
  precoTotalCentavos: DinheiroCentavos;
  valorAntecipadoCentavos: DinheiroCentavos;
}>;

export type ClienteReservaInput = Readonly<{
  nome: string;
  email: string;
  telefoneWhatsapp: string;
}>;

export type CriarReservaInput = Readonly<{
  perfilSlug: string;
  servicoIds: readonly string[];
  inicio: DataHoraISO;
  cliente: ClienteReservaInput;
  observacoes: string | null;
}>;

export type ItemServicoReservaDTO = Readonly<{
  servicoId: string;
  nome: string;
  duracaoMinutos: number;
  intervaloAposMinutos: number;
  precoCentavos: DinheiroCentavos;
  regraCobranca: RegraCobranca;
  valorSinalCentavos: DinheiroCentavos | null;
}>;

export type TipoAlteracaoReserva = "CANCELAMENTO" | "REMARCACAO";

export type SolicitacaoAlteracaoDTO = Readonly<{
  tipo: TipoAlteracaoReserva;
  motivo: string;
  novoInicio: DataHoraISO | null;
  estadoAnterior:
    | "AGUARDANDO_PAGAMENTO"
    | "AGUARDANDO_CONFIRMACAO"
    | "CONFIRMADA";
  solicitadaEm: DataHoraISO;
}>;

export type PermissoesReservaDTO = Readonly<{
  podeInformarPagamento: boolean;
  podeConfirmar: boolean;
  podeRecusar: boolean;
  podeSolicitarCancelamento: boolean;
  podeSolicitarRemarcacao: boolean;
  podeDecidirAlteracao: boolean;
  podeConcluir: boolean;
  podeRegistrarFalta: boolean;
  podeAvaliar: boolean;
}>;

export type ReservaDTO = Readonly<{
  id: string;
  tokenPublico: string;
  estado: EstadoReserva;
  profissional: Readonly<{
    slug: string;
    nomePublico: string;
    telefoneWhatsapp: string;
    fusoHorario: string;
  }>;
  cliente: ClienteReservaInput;
  servicos: readonly ItemServicoReservaDTO[];
  inicio: DataHoraISO;
  fim: DataHoraISO;
  observacoes: string | null;
  precoTotalCentavos: DinheiroCentavos;
  valorAntecipadoCentavos: DinheiroCentavos;
  instrucoesCobrancaExterna: string | null;
  pagamentoInformadoEm: DataHoraISO | null;
  pagamentoConfirmadoEm: DataHoraISO | null;
  expiraEm: DataHoraISO | null;
  solicitacaoAlteracao: SolicitacaoAlteracaoDTO | null;
  permissoes: PermissoesReservaDTO;
}>;

export type ObterReservaPublicaInput = Readonly<{
  tokenReserva: string;
}>;

export type InformarPagamentoInput = Readonly<{
  tokenReserva: string;
}>;

export type DecisaoReserva = "CONFIRMAR" | "RECUSAR";

export type DecidirReservaInput = Readonly<{
  reservaId: string;
  decisao: DecisaoReserva;
  motivo: string | null;
}>;

export type SolicitarAlteracaoReservaInput = Readonly<{
  tokenReserva: string;
  tipo: TipoAlteracaoReserva;
  motivo: string;
  novoInicio: DataHoraISO | null;
}>;

export type DecisaoAlteracao = "APROVAR" | "RECUSAR";

export type DecidirSolicitacaoAlteracaoInput = Readonly<{
  reservaId: string;
  decisao: DecisaoAlteracao;
  motivo: string | null;
}>;

export type ResultadoAtendimento = "CONCLUIDA" | "NAO_COMPARECEU";

export type RegistrarResultadoAtendimentoInput = Readonly<{
  reservaId: string;
  resultado: ResultadoAtendimento;
  pagamentoPresencialConfirmado: boolean;
}>;

export type ListarAgendaInput = Readonly<{
  inicio: DataHoraISO;
  fim: DataHoraISO;
  estados: readonly EstadoReserva[];
}>;

export type ResumoAgendaDTO = Readonly<{
  reservas: readonly ReservaDTO[];
  valores: Readonly<{
    recebidosCentavos: DinheiroCentavos;
    pendentesCentavos: DinheiroCentavos;
    previstosCentavos: DinheiroCentavos;
  }>;
}>;

export declare function salvarGradeSemanalAction(
  input: SalvarGradeSemanalInput,
): Promise<ResultadoAction<GradeSemanalDTO>>;

export declare function obterMinhaGradeSemanalAction(): Promise<
  ResultadoAction<GradeSemanalDTO>
>;

export declare function criarBloqueioAgendaAction(
  input: CriarBloqueioAgendaInput,
): Promise<ResultadoAction<BloqueioAgendaDTO>>;

export declare function removerBloqueioAgendaAction(
  input: RemoverBloqueioAgendaInput,
): Promise<ResultadoAction<{ bloqueioId: string }>>;

export declare function listarMeusBloqueiosAgendaAction(
  input: ListarBloqueiosAgendaInput,
): Promise<ResultadoAction<readonly BloqueioAgendaDTO[]>>;

export declare function calcularHorariosDisponiveisAction(
  input: CalcularHorariosDisponiveisInput,
): Promise<ResultadoAction<readonly HorarioDisponivelDTO[]>>;

export declare function criarReservaAction(
  input: CriarReservaInput,
): Promise<ResultadoAction<ReservaDTO>>;

export declare function obterReservaPublicaAction(
  input: ObterReservaPublicaInput,
): Promise<ResultadoAction<ReservaDTO>>;

export declare function informarPagamentoAction(
  input: InformarPagamentoInput,
): Promise<ResultadoAction<ReservaDTO>>;

export declare function decidirReservaAction(
  input: DecidirReservaInput,
): Promise<ResultadoAction<ReservaDTO>>;

export declare function solicitarAlteracaoReservaAction(
  input: SolicitarAlteracaoReservaInput,
): Promise<ResultadoAction<ReservaDTO>>;

export declare function decidirSolicitacaoAlteracaoAction(
  input: DecidirSolicitacaoAlteracaoInput,
): Promise<ResultadoAction<ReservaDTO>>;

export declare function registrarResultadoAtendimentoAction(
  input: RegistrarResultadoAtendimentoInput,
): Promise<ResultadoAction<ReservaDTO>>;

export declare function listarMinhaAgendaAction(
  input: ListarAgendaInput,
): Promise<ResultadoAction<ResumoAgendaDTO>>;
```

Regras:

- O cliente envia apenas IDs de serviço e o início escolhido. Duração, preços, cobrança, fim e disponibilidade são recalculados no servidor.
- Reserva com cobrança presencial nasce em `AGUARDANDO_CONFIRMACAO`. Reserva com sinal ou valor integral nasce em `AGUARDANDO_PAGAMENTO` e bloqueia o horário por 30 minutos.
- `informarPagamentoAction` muda `AGUARDANDO_PAGAMENTO` para `AGUARDANDO_CONFIRMACAO`; ela registra somente a declaração do cliente, não uma confirmação bancária.
- Quando `expiraEm` for alcançado sem a informação de pagamento, a reserva será tratada como expirada imediatamente. Consultar a reserva, calcular disponibilidade ou tentar ocupar o mesmo horário atualizará o estado para `EXPIRADA` dentro da transação; não haverá dependência de um cron executado a cada minuto.
- Uma alteração de reserva nunca sobrescreve diretamente o horário confirmado. Primeiro cria uma solicitação e muda o estado para `ALTERACAO_SOLICITADA`.
- Ao recusar uma solicitação de alteração, a reserva retorna ao estado anterior. Ao aprovar cancelamento, vai para `CANCELADA`; ao aprovar remarcação, volta para `CONFIRMADA` com o novo horário.
- Conclusão e falta só podem ser registradas depois do horário de início da reserva.
- Valores do painel são estimativas operacionais, não um extrato financeiro.

### 4.4 Módulo `assinaturas`

Responsabilidade: teste grátis, assinatura mensal e permissão para receber novas reservas.

Arquivo das Actions: `@/modulos/assinaturas/acoes.ts`.

```ts
export type EstadoAssinatura =
  | "TESTE_ATIVO"
  | "ATIVA"
  | "PAGAMENTO_ATRASADO"
  | "CANCELAMENTO_AGENDADO"
  | "INATIVA";

export type AssinaturaDTO = Readonly<{
  estado: EstadoAssinatura;
  inicioTeste: DataHoraISO;
  fimTeste: DataHoraISO;
  fimPeriodoAtual: DataHoraISO | null;
  fusoHorario: string;
  receberNovasReservas: boolean;
  somenteLeitura: boolean;
}>;

export type IniciarCheckoutAssinaturaInput = Readonly<{
  urlSucesso: string;
  urlCancelamento: string;
}>;

export type AbrirPortalAssinaturaInput = Readonly<{
  urlRetorno: string;
}>;

export type RedirecionamentoStripeDTO = Readonly<{
  url: string;
}>;

export declare function obterMinhaAssinaturaAction(): Promise<
  ResultadoAction<AssinaturaDTO>
>;

export declare function iniciarCheckoutAssinaturaAction(
  input: IniciarCheckoutAssinaturaInput,
): Promise<ResultadoAction<RedirecionamentoStripeDTO>>;

export declare function abrirPortalAssinaturaAction(
  input: AbrirPortalAssinaturaInput,
): Promise<ResultadoAction<RedirecionamentoStripeDTO>>;
```

Regras:

- O teste de 14 dias começa sem cartão quando o perfil profissional é criado.
- Somente o webhook assinado do Stripe muda a assinatura para ativa, atrasada ou inativa. O retorno do navegador não confirma pagamento.
- Quando a assinatura não permite novas reservas, o perfil sai do diretório e o painel fica somente leitura; o histórico permanece disponível.
- URLs de retorno precisam pertencer a uma origem aprovada pelo sistema.

### 4.5 Módulo `avaliacoes`

Responsabilidade: avaliações públicas, proteção contra abuso e denúncias.

Arquivo das Actions: `@/modulos/avaliacoes/acoes.ts`.

```ts
export type ListarAvaliacoesInput = Readonly<{
  perfilSlug: string;
  paginacao: PaginacaoInput;
}>;

export type AvaliacaoDTO = Readonly<{
  id: string;
  nomeAutor: string;
  nota: 1 | 2 | 3 | 4 | 5;
  comentario: string;
  publicadaEm: DataHoraISO;
}>;

export type EnviarAvaliacaoInput = Readonly<{
  perfilSlug: string;
  nomeAutor: string;
  nota: 1 | 2 | 3 | 4 | 5;
  comentario: string;
  tokenTurnstile: string;
}>;

export type DenunciarAvaliacaoInput = Readonly<{
  avaliacaoId: string;
  emailContato: string;
  motivo: string;
  tokenTurnstile: string;
}>;

export type DenunciaAvaliacaoDTO = Readonly<{
  protocolo: string;
  recebidaEm: DataHoraISO;
}>;

export declare function listarAvaliacoesPublicasAction(
  input: ListarAvaliacoesInput,
): Promise<ResultadoAction<PaginaDTO<AvaliacaoDTO>>>;

export declare function enviarAvaliacaoAction(
  input: EnviarAvaliacaoInput,
): Promise<ResultadoAction<AvaliacaoDTO>>;

export declare function denunciarAvaliacaoAction(
  input: DenunciarAvaliacaoInput,
): Promise<ResultadoAction<DenunciaAvaliacaoDTO>>;
```

Regras:

- Qualquer visitante pode avaliar; uma conta não é obrigatória.
- Avaliações são publicadas imediatamente no MVP.
- Envio e denúncia exigem Turnstile válido e limite de tentativas por origem.
- A denúncia não remove automaticamente a avaliação; ela cria um protocolo e envia o caso ao suporte.

### 4.6 Módulo `notificacoes`

Responsabilidade: e-mails, lembrete de 24 horas e atalhos do WhatsApp.

Arquivo das Actions: `@/modulos/notificacoes/acoes.ts`.

```ts
export type ObterAtalhoWhatsappInput =
  | Readonly<{
      origem: "CLIENTE";
      tokenReserva: string;
      reservaId: null;
      destinatario: "PROFISSIONAL";
    }>
  | Readonly<{
      origem: "PROFISSIONAL";
      tokenReserva: null;
      reservaId: string;
      destinatario: "CLIENTE";
    }>;

export type AtalhoWhatsappDTO = Readonly<{
  url: string;
  telefone: string;
  mensagem: string;
}>;

export declare function obterAtalhoWhatsappAction(
  input: ObterAtalhoWhatsappInput,
): Promise<ResultadoAction<AtalhoWhatsappDTO>>;
```

O lembrete automático não será uma Server Action, pois não nasce de um clique da interface. O contrato interno usado pelo cron será:

```ts
export type ProcessarLembretesInput = Readonly<{
  executadoEm: DataHoraISO;
}>;

export type ProcessarLembretesOutput = Readonly<{
  examinadas: number;
  agendadas: number;
  ignoradas: number;
  falhas: number;
}>;

export declare function processarLembretesDiarios(
  input: ProcessarLembretesInput,
): Promise<ProcessarLembretesOutput>;
```

Regras:

- O atalho só pode ser gerado por uma pessoa autorizada a consultar a reserva.
- O lembrete será enviado 24 horas antes do início da reserva confirmada.
- O processamento será idempotente: executar o cron novamente não poderá duplicar um lembrete já agendado.

## 5. Mapeamento de estados e interface

Os componentes abaixo ficarão em `src/modulos/agenda/componentes/`. Os botões apenas disparam Actions; a permissão real será sempre revalidada no servidor.

| Estado | Componente do cliente | Componente do profissional | Botões do cliente | Botões do profissional |
| --- | --- | --- | --- | --- |
| `AGUARDANDO_PAGAMENTO` | `PainelPagamentoPendente` | `CartaoReservaAguardandoPagamento` | `Copiar dados de pagamento`, `Informar que paguei`, `Solicitar cancelamento` | `Abrir conversa no WhatsApp` |
| `AGUARDANDO_CONFIRMACAO` | `PainelConfirmacaoPendente` | `CartaoReservaAguardandoConfirmacao` | `Abrir conversa no WhatsApp`, `Solicitar cancelamento` | `Confirmar reserva`, `Recusar reserva`, `Abrir conversa no WhatsApp` |
| `CONFIRMADA` | `PainelReservaConfirmada` | `CartaoReservaConfirmada` | `Solicitar cancelamento`, `Solicitar remarcação`, `Abrir conversa no WhatsApp` | `Concluir atendimento`, `Registrar falta`, `Abrir conversa no WhatsApp` |
| `ALTERACAO_SOLICITADA` | `PainelAlteracaoEmAnalise` | `CartaoSolicitacaoAlteracao` | `Abrir conversa no WhatsApp` | `Aprovar alteração`, `Recusar alteração`, `Abrir conversa no WhatsApp` |
| `RECUSADA` | `PainelReservaRecusada` | `CartaoReservaEncerrada` | `Escolher outro horário` | Nenhum botão de mudança de estado |
| `CANCELADA` | `PainelReservaCancelada` | `CartaoReservaEncerrada` | `Fazer nova reserva` | Nenhum botão de mudança de estado |
| `EXPIRADA` | `PainelReservaExpirada` | `CartaoReservaEncerrada` | `Escolher outro horário` | Nenhum botão de mudança de estado |
| `CONCLUIDA` | `PainelAtendimentoConcluido` | `CartaoReservaConcluida` | `Enviar avaliação`, quando ainda permitido | Nenhum botão de mudança de estado |
| `NAO_COMPARECEU` | `PainelNaoComparecimento` | `CartaoReservaNaoCompareceu` | `Abrir conversa no WhatsApp` | Nenhum botão de mudança de estado |

### 5.1 Actions disparadas pelos botões

| Botão | Action |
| --- | --- |
| `Informar que paguei` | `informarPagamentoAction` |
| `Confirmar reserva` ou `Recusar reserva` | `decidirReservaAction` |
| `Solicitar cancelamento` ou `Solicitar remarcação` | `solicitarAlteracaoReservaAction` |
| `Aprovar alteração` ou `Recusar alteração` | `decidirSolicitacaoAlteracaoAction` |
| `Concluir atendimento` ou `Registrar falta` | `registrarResultadoAtendimentoAction` |
| `Abrir conversa no WhatsApp` | `obterAtalhoWhatsappAction` |
| `Enviar avaliação` | `enviarAvaliacaoAction` |
| `Escolher outro horário` ou `Fazer nova reserva` | Navegação para o perfil público; não altera estado. |
| `Copiar dados de pagamento` | Cópia local de dados já carregados; não chama Action. |

### 5.2 Transições permitidas

```text
criar reserva com sinal/integral
  -> AGUARDANDO_PAGAMENTO

criar reserva com pagamento presencial
  -> AGUARDANDO_CONFIRMACAO

AGUARDANDO_PAGAMENTO
  -> AGUARDANDO_CONFIRMACAO  (cliente informa pagamento)
  -> ALTERACAO_SOLICITADA    (cliente solicita cancelamento)
  -> EXPIRADA                (30 minutos sem informar pagamento)

AGUARDANDO_CONFIRMACAO
  -> CONFIRMADA              (profissional confirma)
  -> RECUSADA                (profissional recusa)
  -> ALTERACAO_SOLICITADA    (cliente solicita cancelamento)

CONFIRMADA
  -> ALTERACAO_SOLICITADA    (cliente solicita cancelamento ou remarcação)
  -> CONCLUIDA               (profissional conclui)
  -> NAO_COMPARECEU          (profissional registra falta)

ALTERACAO_SOLICITADA
  -> CANCELADA               (profissional aprova cancelamento)
  -> CONFIRMADA              (profissional aprova remarcação)
  -> estado anterior         (profissional recusa a solicitação)
```

`RECUSADA`, `CANCELADA`, `EXPIRADA`, `CONCLUIDA` e `NAO_COMPARECEU` são estados finais no MVP.

## 6. Rotas planejadas

```text
/
/entrar
/cadastro
/profissionais
/p/[slug]
/reserva/[token]
/painel
/painel/agenda
/painel/servicos
/painel/perfil
/painel/assinatura
/api/webhooks/clerk
/api/webhooks/stripe
/api/cron/lembretes
```

As páginas públicas nunca mostrarão perfis incompletos ou com assinatura inativa. As rotas do painel exigirão autenticação e verificarão a propriedade de cada recurso no servidor.

## 7. Integrações e variáveis de ambiente

| Necessidade | Escolha | Forma de comunicação |
| --- | --- | --- |
| Hospedagem | Vercel | Execução do monólito |
| Banco PostgreSQL | Neon | Prisma |
| Autenticação | Clerk | SDK no servidor e webhook |
| Assinatura mensal | Stripe | Server Actions para checkout/portal e webhook para confirmação |
| E-mails | Resend | Regra interna chamada pelo cron |
| Erros de produção | Sentry e logs da Vercel | Instrumentação interna |
| Proteção contra robôs | Cloudflare Turnstile | Validação dentro das Actions públicas |

O `.env.example` continuará sendo o catálogo das variáveis. Segredos reais ficarão apenas no ambiente local ignorado pelo Git e nos painéis dos fornecedores. A conexão agrupada do Neon será usada em tempo de execução; a conexão direta será reservada para migrações.

## 8. Segurança e consistência

- Toda Action de painel exige sessão válida e verifica se o recurso pertence ao profissional atual.
- Tokens públicos de reserva devem ser aleatórios, longos e impossíveis de enumerar.
- A disponibilidade é recalculada dentro da transação de criação ou remarcação para evitar duas reservas no mesmo horário.
- Estados de reserva só mudam pelas transições descritas neste documento.
- O servidor ignora preço, duração, nome do serviço ou estado enviados pelo navegador e consulta os valores oficiais no banco.
- Actions públicas usam limite de tentativas; avaliações e denúncias também exigem Turnstile.
- Webhooks verificam a assinatura do fornecedor antes de alterar dados.
- Dados de erro enviados à interface não incluem segredos nem detalhes internos.

## 9. Fora do MVP

- Equipes com vários profissionais.
- Marketplace avançado, mapas ou destaques pagos.
- Galeria própria de imagens.
- Reservas recorrentes.
- Reembolso automático.
- Integração automática com WhatsApp.
- Gestão financeira ou contabilidade completa.
- Painel administrativo próprio.
