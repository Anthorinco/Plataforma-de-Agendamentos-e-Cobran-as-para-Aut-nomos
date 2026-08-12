# SaaS Agendamentos

Vocabulário oficial do produto para manter documentação, código e conversas usando os mesmos significados.

## Pessoas e oferta

**Pessoa usuária**:
Pessoa identificada no sistema que pode reservar atendimentos, oferecer serviços ou exercer os dois papéis.
_Evitar_: Conta, usuário genérico

**Profissional**:
Pessoa usuária que publicou uma oferta de atendimentos e possui uma agenda própria.
_Evitar_: Estabelecimento, equipe, fornecedor

**Cliente**:
Pessoa que solicita um atendimento, com conta opcional.
_Evitar_: Consumidor cadastrado, usuário final

**Perfil profissional**:
Identidade pública de um profissional, incluindo categoria, endereço, apresentação e regras gerais de agenda.
_Evitar_: Conta profissional, página da loja

**Serviço**:
Procedimento oferecido pelo profissional com duração, preço, intervalo posterior, local e regra de cobrança externa definidos.
_Evitar_: Produto, item

## Agenda e cobrança

**Janela de atendimento**:
Período semanal recorrente no qual o profissional aceita iniciar atendimentos.
_Evitar_: Slot, turno

**Bloqueio de agenda**:
Período excepcional no qual nenhum atendimento pode ocupar a agenda, mesmo dentro de uma janela de atendimento.
_Evitar_: Indisponibilidade, folga

**Horário disponível**:
Intervalo calculado que comporta todos os serviços escolhidos e seus intervalos sem cruzar bloqueios ou ocupações.
_Evitar_: Slot livre, vaga

**Reserva**:
Solicitação que liga um cliente, um profissional, serviços escolhidos e um período da agenda.
_Evitar_: Agendamento, pedido

**Cobrança externa**:
Valor do atendimento pago diretamente ao profissional, fora do SaaS.
_Evitar_: Pagamento da plataforma, checkout Stripe

**Assinatura**:
Mensalidade paga pelo profissional ao SaaS para manter o perfil ativo e receber novas reservas.
_Evitar_: Pagamento do serviço, plano do cliente
