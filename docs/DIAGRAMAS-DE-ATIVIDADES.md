# Diagramas de Atividades — AgendaJá

Este documento apresenta os fluxos operacionais e de negócio do AgendaJá modelados em diagramas de atividades (Mermaid). Eles detalham a interação entre as personas (Cliente e Profissional), o sistema central (Next.js / Prisma) e os serviços externos integrados (Evolution API / WhatsApp, Mercado Pago, Clerk e Cloudflare Turnstile).

---

## 1. Fluxo de Agendamento Público pelo Cliente

Representa a jornada do cliente ao acessar o link público do profissional até a confirmação e acompanhamento do pedido.

```mermaid
flowchart TD
    Start([Cliente acessa /p/slug]) --> VerifAssinatura{Profissional com assinatura válida?}
    VerifAssinatura -- Não --> Bloqueado[Exibe aviso de agenda indisponível]
    Bloqueado --> FimInvalido([Fim do Fluxo])

    VerifAssinatura -- Sim --> SelecionarServicos[Seleciona 1 ou mais serviços]
    SelecionarServicos --> CalcularTotal[Sistema calcula duração total e valor em centavos]
    CalcularTotal --> SelecionarData[Cliente escolhe data no calendário]
    SelecionarData --> ConsultarSlots[Sistema cruza janelas ativas, reservas e bloqueios]
    ConsultarSlots --> ExibirHorarios[Exibe slots de horários disponíveis]
    
    ExibirHorarios --> EscolheHorario[Cliente seleciona horário de início]
    EscolheHorario --> PreencheForm[Informa nome, e-mail, WhatsApp e observações]
    PreencheForm --> ValidaTurnstile{Validação Turnstile antispam OK?}
    
    ValidaTurnstile -- Falha --> ErroSpam[Exibe erro de segurança / captcha inválido]
    ErroSpam --> PreencheForm
    
    ValidaTurnstile -- Sucesso --> IniciaTransacao[Server Action: Inicia Transação ACID]
    IniciaTransacao --> TravaConcorrencia[Aplica Advisory Lock & Restrição GIST PostgreSQL]
    
    TravaConcorrencia --> ConflitoHorario{Horário ainda disponível?}
    ConflitoHorario -- Horário Ocupado --> Rollback[Desfaz transação e avisa conflito]
    Rollback --> ConsultarSlots
    
    ConflitoHorario -- Livre --> CriarReserva[Grava Reserva + Itens de Serviço]
    CriarReserva --> GravaHistorico[Grava HistoricoReserva: ator CLIENTE]
    GravaHistorico --> RegistraCliente[Cria ou atualiza ClienteProfissional]
    RegistraCliente --> EnfileiraNotificacao[Grava NotificacaoReserva e EntregaNotificacao]
    EnfileiraNotificacao --> Commit[Commit da transação no banco]
    
    Commit --> DisparoImediato[Dispara tentativa imediata de WhatsApp via Evolution API]
    DisparoImediato --> Redireciona[Redireciona cliente para /reserva/token]
    
    Redireciona --> TipoCobranca{Regra de cobrança do serviço?}
    TipoCobranca -- Presencial --> AguardaConf[Estado: AGUARDANDO_CONFIRMACAO]
    TipoCobranca -- Sinal ou Integral --> AguardaPag[Estado: AGUARDANDO_PAGAMENTO]
    
    AguardaPag --> ClientePaga[Cliente realiza pagamento externo via Pix]
    ClientePaga --> InformaPag[Clica em 'Informar Pagamento' na tela de acompanhamento]
    InformaPag --> AguardaConf
    
    AguardaConf --> FimSucesso([Acompanha status na tela pública])
```

---

## 2. Ciclo de Decisão e Gestão da Reserva pelo Profissional

Demonstra o controle operacional do profissional sobre os pedidos recebidos, aceite/recusa, atendimento e quitação financeira.

```mermaid
flowchart TD
    InicioProf([Profissional acessa /painel ou recebe WhatsApp]) --> VisualizaReserva[Visualiza detalhes da reserva e comprovante]
    
    VisualizaReserva --> AvaliaPedido{Aceitar o agendamento?}
    
    AvaliaPedido -- Recusar --> InformaMotivoRecusa[Informa justificativa de recusa obrigatória]
    InformaMotivoRecusa --> TransitaRecusada[Transita reserva para RECUSADA]
    TransitaRecusada --> GravaHistRecusa[Grava Histórico: ator PROFISSIONAL]
    GravaHistRecusa --> NotificaRecusa[Enfileira e envia WhatsApp de recusa ao cliente]
    NotificaRecusa --> FimRecusa([Fim: Horário liberado na agenda])
    
    AvaliaPedido -- Aceitar --> TransitaConfirmada[Transita reserva para CONFIRMADA]
    TransitaConfirmada --> GravaHistConf[Grava Histórico: ator PROFISSIONAL]
    GravaHistConf --> NotificaConf[Enfileira e envia WhatsApp de confirmação com dados]
    NotificaConf --> AguardaDataAtendimento[Aguarda data e hora do atendimento]
    
    AguardaDataAtendimento --> ClienteCompareceu{Cliente compareceu ao local?}
    
    ClienteCompareceu -- Não (No-Show) --> MarcaNaoCompareceu[Marca estado como NAO_COMPARECEU]
    MarcaNaoCompareceu --> FimNoShow([Atendimento encerrado sem serviço])
    
    ClienteCompareceu -- Sim --> ExecutaServico[Realiza o atendimento]
    ExecutaServico --> VerificaQuitacao{Valor total foi quitado?}
    
    VerificaQuitacao -- Pendência Presencial --> RegistraQuitacao[Marca 'Pagamento Presencial Confirmado']
    RegistraQuitacao --> ConcluirAtendimento[Transita reserva para CONCLUIDA]
    
    VerificaQuitacao -- Já Quitado --> ConcluirAtendimento
    
    ConcluirAtendimento --> GravaHistConcluida[Grava Histórico: ator PROFISSIONAL]
    ConcluirAtendimento --> LiberaAvaliacao[Habilita envio de Avaliação única para o cliente]
    LiberaAvaliacao --> FimSucessoProf([Atendimento concluído com sucesso])
```

---

## 3. Orquestração da Fila de Notificações, Lembretes e Bot WhatsApp

Ilustra a arquitetura assíncrona orientada a eventos para despacho de mensagens e interação bidirecional do cliente via WhatsApp.

```mermaid
flowchart TD
    subgraph Emissao [1. Emissão e Agendamento]
        EvtReserva[Evento no Ciclo da Reserva] --> CriaFila[Cria NotificacaoReserva tipo específica]
        CriaFila --> CriaEntrega[Cria EntregaNotificacao com estado PENDENTE]
        CriaFila --> DefineHorarios[Calcula lembretes: Imediato, 24h antes e 2h antes]
    end

    subgraph Processamento [2. Worker / Cron de Mensageria]
        CronJob([Cron periódico: /api/cron/lembretes]) --> BuscaPendentes[Busca entregas PENDENTES prontas para envio]
        BuscaPendentes --> BloqueioOtimista[Aplica bloqueio temporário bloqueadoAte]
        BloqueioOtimista --> EnviaEvolution[Chama API da Evolution WhatsApp]
        
        EnviaEvolution --> RespostaAPI{Envio aceito pela Evolution API?}
        RespostaAPI -- Sim --> MarcaEnviada[Marca entrega como ENVIADA e grava data/ID externo]
        RespostaAPI -- Falha / Timeout --> IncrementaTentativa[Incrementa contador tentativas]
        IncrementaTentativa --> MaxTentativas{Atingiu limite de tentativas?}
        MaxTentativas -- Não --> AplicaBackoff[Calcula proximaTentativaEm com backoff]
        MaxTentativas -- Sim --> MarcaFalha[Marca EntregaNotificacao como FALHOU]
    end

    subgraph EntradaBot [3. Webhook de Entrada e Interação do Bot]
        ClienteResponde([Cliente envia mensagem no WhatsApp]) --> WebhookEvolution[/api/webhooks/whatsapp]
        WebhookEvolution --> ValidaAssinatura{Assinatura HMAC do Webhook válida?}
        ValidaAssinatura -- Não --> Rejeita401[Retorna 401 Não Autorizado]
        
        ValidaAssinatura -- Sim --> SalvaEvento[Grava EventoWhatsAppRecebido com deduplicação]
        SalvaEvento --> CarregaSessao[Recupera ou inicia SessaoWhatsApp do cliente]
        
        CarregaSessao --> OpcaoBot{Opção digitada pelo cliente}
        OpcaoBot -- '1' Confirmar --> BotConfirma[Atualiza reserva para CONFIRMADA via ator WHATSAPP]
        OpcaoBot -- '2' Cancelar --> BotCancela[Atualiza reserva para CANCELADA via ator WHATSAPP]
        OpcaoBot -- Outro Texto --> ExibeMenu[Monta mensagem de menu com opções válidas]
        
        BotConfirma --> EnfileiraResposta[Cria EntregaMensagemWhatsApp de resposta]
        BotCancela --> EnfileiraResposta
        ExibeMenu --> EnfileiraResposta
        EnfileiraResposta --> DisparoBot[Envia resposta ao cliente via Evolution API]
    end
```

---

## 4. Ciclo de Vida da Assinatura SaaS e Webhooks Mercado Pago

Descreve o fluxo de monetização, período de teste, renovação de assinatura via Mercado Pago e tratamento de inadimplência.

```mermaid
flowchart TD
    CadastroProf([Profissional conclui cadastro]) --> IniciaTrial[Cria Assinatura com estado TESTE_ATIVO]
    IniciaTrial --> DefinePrazoTrial[Define fimTeste = Hoje + 7 dias]
    
    DefinePrazoTrial --> UsoSaaS[Profissional usa sistema plenamente]
    UsoSaaS --> VerificaPrazo{Periodo de teste expirou?}
    
    VerificaPrazo -- Não --> UsoSaaS
    VerificaPrazo -- Sim e Sem Assinatura --> SuspendeConta[Transita estado para INATIVA]
    SuspendeConta --> BloqueiaAgenda[Bloqueia novos agendamentos no perfil público]
    
    UsoSaaS --> AcessaPlanos[Profissional clica em 'Assinar Plano' no Painel]
    AcessaPlanos --> CheckoutMP[Gera sessão de checkout recorrente no Mercado Pago]
    CheckoutMP --> RealizaPagamento[Profissional informa Cartão ou autoriza Pix]
    
    RealizaPagamento --> WebhookMP[/api/webhooks/mercadopago]
    WebhookMP --> ValidaHMACMP{Assinatura x-signature válida?}
    ValidaHMACMP -- Não --> ErroHMAC[Retorna 401 Unauthorized]
    
    ValidaHMACMP -- Sim --> GravaEventoMP[Registra EventoMercadoPagoRecebido idempotente]
    GravaEventoMP --> ConsultaAssinaturaMP[Obtém dados da preapproval no Mercado Pago]
    
    ConsultaAssinaturaMP --> StatusMP{Status retornado pela API}
    StatusMP -- 'authorized' --> AtivaAssinatura[Atualiza Assinatura para ATIVA]
    AtivaAssinatura --> AtualizaVigencia[Atualiza fimPeriodoAtual para +30 dias]
    AtualizaVigencia --> LiberaUso[Desbloqueia funcionalidades do perfil]
    
    StatusMP -- 'paused' / Falha Cobrança --> MarcaAtraso[Atualiza Assinatura para PAGAMENTO_ATRASADO]
    MarcaAtraso --> EnviaAlertaCobranca[Notifica profissional sobre falha de renovação]
    
    StatusMP -- 'cancelled' --> AgendaCancelamento[Marca Assinatura como CANCELAMENTO_AGENDADO]
    AgendaCancelamento --> ExpiraAcesso[Ao findar o período pago, transita para INATIVA]
```

---

## 5. Fluxo de Avaliação Pós-Atendimento e Denúncias

Modela o recebimento de avaliações após o encerramento do serviço e o canal de contestação de abusos.

```mermaid
flowchart TD
    ReservaFinalizada([Reserva no estado CONCLUIDA]) --> NotificaCliente[Cliente recebe convite para avaliar]
    NotificaCliente --> AcessaFormAvaliacao[Acessa formulário de avaliação da reserva]
    
    AcessaFormAvaliacao --> VerificaUnicidade{Já existe avaliação para este reservaId?}
    VerificaUnicidade -- Sim --> BloqueiaDuplicata[Impede novo envio: limite de 1 por atendimento]
    
    VerificaUnicidade -- Não --> PreencheAvaliacao[Cliente preenche nota de 1 a 5 e comentário]
    PreencheAvaliacao --> SubmeteAvaliacao[Submete Server Action de avaliação]
    SubmeteAvaliacao --> ValidaNota{Nota entre 1 e 5 e texto válido?}
    ValidaNota -- Não --> ErroForm[Retorna erro de validação Zod]
    
    ValidaNota -- Sim --> PersisteAvaliacao[Grava Avaliacao vinculada ao Perfil e à Reserva]
    PersisteAvaliacao --> ExibePerfil[Avaliação fica visível no perfil público /p/slug]
    
    ExibePerfil --> DenunciaAberta{Houve denúncia de abuso?}
    DenunciaAberta -- Não --> MantemPublicada([Avaliação permanece ativa])
    
    DenunciaAberta -- Sim --> FormulárioDenuncia[Usuário/Profissional informa motivo e e-mail]
    FormulárioDenuncia --> CriaDenuncia[Gera DenunciaAvaliacao com protocolo UUID]
    CriaDenuncia --> FilaSuporte[Enfileira notificação para equipe de moderação]
    FilaSuporte --> AnaliseModeracao([Equipe analisa e toma providências])
```
