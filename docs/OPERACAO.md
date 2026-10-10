# Operação

Este guia descreve configurações do repositório, sem atestar o estado atual de servidores, contas ou produção.

## Publicação e banco

- A aplicação usa Node.js 24.x. Instalação: `npm ci`; compilação: `npm run build`; execução local de produção: `npm start`.
- `vercel.json` define a região `gru1` e uma chamada diária de `/api/cron/lembretes` às 06:00 UTC.
- Configure variáveis no ambiente de destino. Variáveis `NEXT_PUBLIC_*` são incorporadas ao build; mudanças exigem nova compilação/publicação.
- Antes de migração de produção, confirme o banco de destino e a disponibilidade de backup/restauração. Aplique migrações versionadas com `npx prisma migrate deploy` usando `DIRECT_URL`; não use `migrate dev`, `reset` ou `db push` em produção.
- Em múltiplas instâncias, confira `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` estável conforme o exemplo de ambiente.

## Identificação HTTP e contato de segurança

- `next.config.ts` desativa o cabeçalho `X-Powered-By` do Next.js. A mudança exige nova compilação/publicação.
- `public/.well-known/security.txt` publica o contato existente de suporte para relatos de segurança, conforme a [RFC 9116](https://www.rfc-editor.org/rfc/rfc9116.html). `/security.txt` redireciona para esse caminho; a resposta usa `text/plain; charset=utf-8`.
- Revise o contato e renove `Expires` antes de **30/09/2027**, mantendo a validade inferior a um ano a partir da revisão. Atualize `Canonical` se o domínio público mudar.
- Na consulta pública de **09/10/2026**, o site respondeu `X-Powered-By: Next.js`, `Server: hcdn` e 404 nos dois caminhos de `security.txt`. Esses são os resultados anteriores à publicação desta alteração.
- `Server: hcdn` identifica a CDN da Hostinger sem expor versão. Esse cabeçalho é controlado pela hospedagem/CDN; sua presença isolada não comprova uma vulnerabilidade. Para ocultá-lo, consulte a configuração ou o suporte do provedor.
- Depois da publicação, confira a ausência de `X-Powered-By`, o status 200 e o conteúdo de `/.well-known/security.txt`, e o redirecionamento de `/security.txt`. Se a CDN ainda servir respostas antigas, invalide o cache e confira novamente.

## Integrações

| Entrada | Configuração e verificação |
| --- | --- |
| Clerk | Webhook em `/api/webhooks/clerk`; conferir assinatura e sincronização do usuário. |
| Mercado Pago | Webhook em `/api/webhooks/mercadopago`; conferir segredo, evento e estado da assinatura persistida. |
| Evolution API | Endpoint HTTPS em `EVOLUTION_API_URL`, hostname em `EVOLUTION_API_HOST_PERMITIDO`, chave e URL pública do webhook WhatsApp. |
| Resend | Chave, remetente e domínio configurados; confirmar entrega real separadamente. |
| Turnstile | Chaves do ambiente e domínio correspondente; conferir validação nas entradas públicas. |

Não confunda disponibilidade de configuração com sucesso da integração. Para Mercado Pago, observe os processadores em `src/modulos/assinaturas/`; preços e ciclos estão em `plano.ts` e incluem mensal, anual e valor legado.

## Notificações e cron

`GET /api/cron/lembretes` exige `Authorization: Bearer <CRON_SECRET>`. Sem segredo retorna 503; autorização inválida retorna 401. O processamento usa registros persistentes de notificação/entrega, tentativas e bloqueios temporários.

Há um timer adicional em `infra/agendaja-cron/` com intervalo de cinco minutos. O disparo diário configurado na Vercel, isoladamente, não oferece a mesma frequência para lembretes próximos do atendimento. Verifique qual agendador está ativo no ambiente real.

Os arquivos systemd esperam:

- Script `/home/ubuntu/agendaja-cron.sh`, correspondente a `infra/agendaja-cron/cron.sh`.
- Ambiente privado `/home/ubuntu/.config/agendaja-cron.env`, contendo `APP_URL` e `CRON_SECRET`.
- Serviço `agendaja-cron.service` e timer `agendaja-cron.timer`.

Os caminhos e usuário são específicos da configuração existente; revise antes de instalar em outro servidor. Após instalação autorizada, confira `systemctl status agendaja-cron.timer` e `journalctl -u agendaja-cron.service`. Não imprima o arquivo privado de ambiente.

## Evolution na VPS

`infra/evolution-watchdog/` contém o watchdog e o timer. O script verifica `http://127.0.0.1:8080/` e pode reiniciar `evolution-api` via Docker Compose em `/home/ubuntu/evolution-api`. A unidade executa `/home/ubuntu/watchdog.sh` como usuário `ubuntu`.

A recuperação está em [scripts/operacao](../scripts/README.md). Essa ferramenta provisiona um destino remoto e restaura backups privados; exige revisão do script, confirmação do destino e acesso aos backups. Não faz parte do desenvolvimento local nem do deploy rotineiro do Next.js.

## Diagnóstico

Identifique primeiro o recurso e o ambiente afetados. Consulte logs operacionais e registros persistidos, procurando correlação de evento e estado de entrega. Não apague filas para resolver atraso: isso elimina a possibilidade de reprocessamento.

Na limpeza de 27/09/2026 foram retirados scripts antigos com uma chave Evolution literal. O responsável deve rotacionar a chave exposta e atualizar consumidores; a exclusão de arquivos não revoga credenciais nem elimina o histórico Git.
