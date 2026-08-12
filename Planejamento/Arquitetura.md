# Arquitetura do SaaS Agendamentos

## Objetivo

O produto será um MVP comercial brasileiro para profissionais individuais de Tatuagem, Barbearia ou Maquiagem. Ele reduzirá o trabalho manual de organizar horários e ajudará a registrar pagamentos feitos diretamente entre profissional e cliente.

A aplicação será um monólito modular: frontend, servidor e regras ficam no mesmo projeto Next.js, enquanto cada assunto do negócio permanece concentrado em seu próprio módulo.

## Decisões do produto

### Contas e perfis

- Uma mesma conta pode atuar como cliente e profissional.
- O cliente pode reservar sem conta e criar uma conta opcional depois.
- O profissional escolhe uma única categoria: Tatuagem, Barbearia ou Maquiagem.
- Perfis completos com teste ou assinatura ativa aparecem automaticamente no diretório.
- O link público seguirá o formato `/p/nome-do-profissional`.
- O perfil pode exibir a foto da conta, endereço completo, Instagram e WhatsApp.

### Serviços e agenda

- Cada serviço tem duração fixa, intervalo posterior, preço e tipo de local.
- O local pode ser endereço fixo, domicílio do cliente ou local combinado.
- O cliente pode combinar serviços compatíveis na mesma reserva.
- A duração ocupada soma serviços e intervalos; cobranças antecipadas também são somadas.
- A disponibilidade usa grade semanal e bloqueios de datas ou períodos específicos.
- Os padrões são 2 horas de antecedência mínima e 60 dias de janela futura, ambos configuráveis.
- Não haverá recorrência no MVP.
- A reserva possui um campo opcional de observações.

### Reserva e pagamento externo

- O dinheiro do atendimento não passa pelo SaaS.
- Cada serviço escolhe entre sinal antecipado, valor integral antecipado ou pagamento presencial.
- Ao iniciar pagamento antecipado, o horário fica bloqueado por 30 minutos.
- Se o cliente não informar o pagamento nesse prazo, o bloqueio é considerado expirado.
- Depois de informar “paguei”, o horário permanece bloqueado até o profissional confirmar ou recusar.
- O profissional registra atendimento concluído, falta e pagamento presencial.
- O painel soma valores recebidos, pendentes e previstos como estimativa, não como extrato bancário.

Estados previstos para a futura reserva:

```text
AGUARDANDO_PAGAMENTO
AGUARDANDO_CONFIRMACAO
CONFIRMADA
ALTERACAO_SOLICITADA
RECUSADA
CANCELADA
EXPIRADA
CONCLUIDA
NAO_COMPARECEU
```

### Cancelamentos e avaliações

- Cliente solicita cancelamento ou remarcação; o profissional aprova ou recusa.
- O SaaS não executa reembolsos de pagamentos externos.
- A política final precisa de revisão jurídica antes do lançamento e deve respeitar os direitos aplicáveis a contratações online.
- Avaliações com nota e comentário podem ser enviadas por qualquer visitante.
- A publicação é imediata, protegida por Cloudflare Turnstile e limite de tentativas.
- Denúncias são encaminhadas ao e-mail de suporte e tratadas manualmente no início.

### Assinatura do SaaS

- Haverá um único plano mensal no Stripe.
- O teste grátis dura 14 dias e começa sem exigir cartão.
- Ao terminar o teste ou perder a assinatura, o perfil entra em modo somente leitura, sai do diretório e não recebe novas reservas.
- Dados e histórico permanecem guardados para permitir reativação.

## Módulos planejados

| Módulo | Responsabilidade futura |
| --- | --- |
| `agenda` | Disponibilidade, conflitos, bloqueios, reservas e estados do atendimento. |
| `assinaturas` | Teste grátis, acesso ao produto e situação da assinatura. |
| `avaliacoes` | Notas, comentários, proteção contra abuso e denúncias. |
| `notificacoes` | E-mails, lembrete de 24 horas e atalhos do WhatsApp. |
| `perfis` | Perfil profissional, categoria, diretório, endereço e link público. |
| `servicos` | Catálogo, duração, intervalo, local e cobrança externa. |

Cada módulo terá uma interface pequena. Adaptadores para fornecedores externos serão criados apenas quando houver uma segunda implementação real, como a integração de produção e uma versão controlada para testes.

## Rotas planejadas

Estas rotas são documentação, não serão criadas no scaffold:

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

## Fornecedores futuros

| Necessidade | Escolha |
| --- | --- |
| Hospedagem | Vercel |
| Banco PostgreSQL | Neon |
| Acesso ao banco | Prisma |
| Autenticação | Clerk |
| Assinatura mensal | Stripe |
| E-mails | Resend |
| Erros de produção | Sentry e logs da Vercel |
| Proteção contra robôs | Cloudflare Turnstile |

O lembrete será agendado no Resend quando estiver dentro da janela permitida. Uma tarefa diária da Vercel cuidará de reservas mais distantes, mantendo compatibilidade com a infraestrutura inicial de baixo custo.

## Variáveis de ambiente

O arquivo `.env.example` é o catálogo das variáveis. Valores reais ficam apenas em `.env` local e nos painéis dos fornecedores. A conexão agrupada do Neon será usada pela aplicação; a conexão direta será reservada para migrações.

## Fora do MVP

- Equipes com vários profissionais.
- Marketplace avançado, mapas ou destaques pagos.
- Galeria própria de imagens.
- Agendamentos recorrentes.
- Reembolso automático.
- Integração automática com WhatsApp.
- Gestão financeira ou contabilidade completa.
- Painel administrativo próprio.
