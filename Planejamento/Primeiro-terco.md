# Primeiro terço do SaaS

## Objetivo desta etapa

Construir a base da oferta do profissional antes de expor reservas ao público. Ao final, o domínio saberá representar e validar perfis, serviços e disponibilidade, e calcular horários sem conflito.

## Entregas agora

- Vocabulário oficial em `CONTEXT.md`.
- Modelos Prisma de perfil profissional, serviço, janela de atendimento e bloqueio de agenda.
- Regras de serviço para duração, preço, intervalo e cobrança externa.
- Combinação de vários serviços compatíveis.
- Cálculo de horários disponíveis dentro de uma ou mais janelas, descontando bloqueios e ocupações.
- Testes rápidos cobrindo as regras centrais.

## Segundo terço

- Conexão real com Neon e migrações aplicadas.
- Autenticação com Clerk e ativação do perfil profissional.
- Painel para editar perfil, serviços e agenda.
- Diretório e perfil público usando dados reais.

## Terço final

- Fluxo completo de reserva e confirmação de pagamento externo.
- Solicitações de cancelamento e remarcação.
- Assinatura mensal no Stripe.
- E-mails e lembretes com Resend.
- Avaliações, Turnstile, denúncias e monitoramento com Sentry.

Não serão criadas interfaces de persistência ou adaptadores enquanto houver apenas uma implementação prevista. O módulo de domínio será consumido diretamente pelos futuros casos de uso.
