# Plataforma de Agendamentos e Cobranças para Autônomos

A **Plataforma de Agendamentos e Cobranças para Autônomos** é uma solução **SaaS B2B2C** voltada para resolver duas dores centrais do mercado autônomo (personal trainers, psicólogos, consultores, barbeiros): o tempo gasto marcando horários manualmente no WhatsApp e o prejuízo com clientes que faltam sem avisar (*no-shows*).

O profissional autônomo se cadastra, define sua grade de horários e seus serviços. O cliente final acessa um link público, escolhe o horário e **só garante a reserva se realizar o pagamento** (integral ou uma taxa de sinal) no ato do agendamento.

---

## 1. Escopo Funcional

### Painel do Profissional (Autenticado)
* **Gestão de Serviços:** Cadastro de serviços com nome, descrição, duração (ex: 45 min, 60 min) e preço.
* **Configuração de Grade:** Definição de horários de atendimento por dia da semana (ex: Segunda a Sexta, das 08h às 18h, com pausa das 12h às 13h).
* **Agenda Central:** Visualização de compromissos confirmados, pendentes e histórico de faturamento.

### Página Pública do Cliente (Não Autenticado)
* **Seleção de Slot:** Visualização dos dias e horários reais disponíveis (com cálculo automatizado de choque de horários).
* **Checkout e Reserva:** Formulário simples (Nome, E-mail, Telefone) integrado ao gateway de pagamento.

---

## 2. Modelagem do Banco de Dados

### Diagrama de Entidades e Relacionamentos

```text
[ User (Profissional) ] 1 --- N [ Service ]
[ User (Profissional) ] 1 --- N [ AvailabilityRule ]
[ Service ]             1 --- N [ Booking ]
[ Booking ]             1 --- 1 [ Payment ]
```
