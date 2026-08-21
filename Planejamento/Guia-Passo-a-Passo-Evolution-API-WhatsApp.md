# Operação segura da Evolution API

A Evolution funciona como um aparelho conectado ao WhatsApp. Por isso, mensagens do número conectado passam pela VPS. Filtros reduzem o risco, mas não o eliminam; um número exclusivo de trabalho é recomendado.

## Antes de conectar um número

- mantenha `WHATSAPP_BOT_ENABLED=false`;
- rotacione qualquer chave que já apareceu em arquivo ou conversa;
- use um Cloudflare Named Tunnel com domínio fixo, nunca Quick Tunnel;
- exponha a porta da Evolution somente em `127.0.0.1` na VPS;
- proteja o acesso administrativo com Cloudflare Access;
- desabilite manager, documentação e listagem pública de instâncias;
- restrinja CORS ao domínio do agendaJá;
- desabilite a persistência de mensagens, contatos, conversas e histórico;
- ative rotação de logs e não registre telefone, mensagem, QR Code ou token;
- fixe uma versão estável da imagem por digest e registre a versão instalada.

## Webhook de cada profissional

Cada instância pertence a um único perfil profissional. Ao criar a instância, o agendaJá configura somente o evento `MESSAGES_UPSERT`, `base64=false` e um cabeçalho `Authorization: Bearer <segredo-aleatório>`. O banco guarda apenas o hash desse segredo.

O segredo global `EVOLUTION_API_KEY` serve para o agendaJá chamar a Evolution. Ele nunca autentica mensagens recebidas no webhook.

## Ativação da conversa

A primeira mensagem do cliente precisa vir do link público `wa.me` e conter o código de ativação. Mensagens pessoais sem esse código não criam sessão, não recebem resposta e não entram nos logs. A sessão ativada expira em 30 minutos.

## Liberação gradual

1. Verifique `health` e `connectionState` a partir da própria VPS.
2. Conecte somente um número de teste.
3. Teste conversas pessoais ignoradas e um fluxo completo de reserva.
4. Mantenha o teste por 48 horas.
5. Libere para três profissionais.
6. Meça 1, 5 e 10 instâncias; CPU e memória devem ficar abaixo de 70%.
7. Aumente `WHATSAPP_MAX_INSTANCES` somente após essa medição.
8. Ative `WHATSAPP_BOT_ENABLED=true` apenas depois de todos os gates.

Rollback: volte `WHATSAPP_BOT_ENABLED=false` e desative os webhooks na Evolution. Reservas e histórico permanecem no banco.
