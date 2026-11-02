# Operação

Este guia descreve configurações do repositório, sem atestar o estado atual de servidores, contas ou produção.

## Publicação e banco

- A aplicação usa Node.js 24.x. Instalação: `npm ci`; compilação: `npm run build`; execução local de produção: `npm start`.
- Tailwind e `@tailwindcss/postcss` estão temporariamente fixados em `4.3.3`: em 02/11/2026, a versão `4.3.4` referenciava `@tailwindcss/oxide-wasm32-wasi@4.3.4`, ausente no registro npm, e bloqueava `npm ci`. Antes de atualizar esse par, valide o lockfile sem `node_modules` preexistente e confirme uma instalação limpa; não remova a verificação de `npm ci` da CI.
- `vercel.json` define a região `gru1` e uma chamada diária de `/api/cron/lembretes` às 06:00 UTC.
- Configure variáveis no ambiente de destino. Variáveis `NEXT_PUBLIC_*` são incorporadas ao build; mudanças exigem nova compilação/publicação.
- Antes de migração de produção, confirme o banco de destino e a disponibilidade de backup/restauração. Aplique migrações versionadas com `npx prisma migrate deploy` usando `DIRECT_URL`; não use `migrate dev`, `reset` ou `db push` em produção.
- Em múltiplas instâncias, confira `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` estável conforme o exemplo de ambiente.

## Bancos por profissional

Sem `DATABASE_SHARDS_JSON`, o runtime mantém a conexão única. Com a distribuição habilitada, configure:

- `DATABASE_URL` e `DIRECT_URL`: preservam as conexões principal agrupada e direta.
- `DATABASE_SHARDS_JSON`: JSON privado com `[{"id":"principal","url":"URL_AGRUPADA_PRINCIPAL"},{"id":"secundario","url":"URL_AGRUPADA_SECUNDARIA"}]`. O primeiro deve coincidir com `DATABASE_URL`; IDs e destinos precisam ser únicos.
- `DIRECT_DATABASE_SHARDS_JSON`: os mesmos IDs com conexões diretas, usado pelo comando `npm run prisma:migrate:shards`. Confira os destinos antes da execução; ele interrompe no primeiro erro.
- `SHARD_REGISTRY_PATH`: arquivo SQLite em pasta privada, persistente e compartilhada por todos os processos no mesmo host. Não colocar sob `public/` nem em diretório removido pelo build.
- `CRON_CACHE_DIR`: continua compartilhado. Cada banco possui sua própria espera, identificada pela conexão e pela configuração do bot.

O endpoint autenticado `/api/cron/lembretes` responde com o vetor `bancos` quando há vários destinos. HTTP 200 pode indicar processamento ou espera; uma falha em um banco produz HTTP 503 com o resultado parcial. A assinatura de autenticação do cron e dos webhooks permanece obrigatória. Use somente o agendador externo atual.

Na primeira execução, o registro é preenchido a partir dos bancos configurados. Cadastro, reservas, avaliações e integrações atualizam suas localizações após persistir; o cron reconcilia pendências. O catálogo é uma projeção local e pode ficar temporariamente desatualizado após uma interrupção. Os perfis existentes mantêm o destino; novos perfis usam o destino com menos atribuições. Alterações manuais via SQL exigem reconciliação antes de usar novos slugs/tokens pela aplicação.

Preserve o arquivo SQLite e sua cópia consistente `.backup.sqlite` nos backups operacionais. O cron gera a cópia após processamento; a inicialização também gera uma cópia. Não copie somente o arquivo principal enquanto houver gravações em WAL: use a cópia consistente. Em perda do índice, restaure seu backup; a inicialização pode reconstruir localizações dos registros confirmados lendo os bancos, mas atribuições ainda sem perfil confirmado não podem ser inferidas somente dos dados.

Para adicionar outro destino, prepare o esquema com as migrações, inclua suas conexões agrupada/direta e só então publique a configuração. Isso não move profissionais existentes. Não altere os IDs nem retire um banco que contenha profissionais. Depois que houver registros no secundário, desabilitar a distribuição ou voltar a uma versão que só consulta `DATABASE_URL` ocultaria esses registros; qualquer reversão deve preservar o roteamento ou migrar os profissionais de volta com validação.

O estudo, os limites do Free e as verificações do piloto estão em [Neon e escala](NEON-E-ESCALA.md). Os testes reais são opt-in com `AGENDAJA_VALIDAR_SHARDS=true`, conexões privadas e `SHARD_REGISTRY_PATH` de validação separado do registro publicado; não usar o registro de produção nesses testes.

## Identificação HTTP e contato de segurança

- `next.config.ts` desativa o cabeçalho `X-Powered-By` do Next.js. A mudança exige nova compilação/publicação.
- `public/.well-known/security.txt` publica o contato existente de suporte para relatos de segurança, conforme a [RFC 9116](https://www.rfc-editor.org/rfc/rfc9116.html). `/security.txt` redireciona para esse caminho; a resposta usa `text/plain; charset=utf-8`.
- Revise o contato e renove `Expires` antes de **30/09/2027**, mantendo a validade inferior a um ano a partir da revisão. Atualize `Canonical` se o domínio público mudar.
- Na consulta pública de **09/10/2026**, o site respondeu `X-Powered-By: Next.js`, `Server: hcdn` e 404 nos dois caminhos de `security.txt`. Esses são os resultados anteriores à publicação desta alteração.
- `Server: hcdn` identifica a CDN da Hostinger sem expor versão. Esse cabeçalho é controlado pela hospedagem/CDN; sua presença isolada não comprova uma vulnerabilidade. Para ocultá-lo, consulte a configuração ou o suporte do provedor.
- Depois da publicação, confira a ausência de `X-Powered-By`, o status 200 e o conteúdo de `/.well-known/security.txt`, e o redirecionamento de `/security.txt`. Se a CDN ainda servir respostas antigas, invalide o cache e confira novamente.

## Integrações

### Origem dos limites públicos

Antes de publicar fora da Vercel, configure `ORIGEM_IP_CABECALHO` com o único header que o ingress realmente remove e sobrescreve: `x-forwarded-for`, `x-real-ip` ou `cf-connecting-ip`. Para `x-forwarded-for`, a aplicação usa o último IP; os demais usam o primeiro. Não escolha um header apenas por ele aparecer nas requisições. Confira a política do proxy e impeça acesso direto à origem; um header vindo livremente do cliente não autentica o IP.

Na Vercel, `VERCEL=1` seleciona `x-vercel-forwarded-for` por padrão. A aplicação não alterna entre headers se o selecionado estiver ausente ou inválido. Sem seleção confiável, usa `origem-desconhecida`: a proteção permanece ativa, mas os visitantes compartilham a cota. Portanto a configuração do ingress é necessária para preservar cotas individuais fora da Vercel.

Os três webhooks impõem o teto de 256 KiB durante a leitura e cancelam o stream no primeiro bloco que ultrapassa esse limite, mesmo sem `Content-Length`. Mantenha também um teto e timeout no ingress, que pode receber dados antes de o handler começar a lê-los.

No Pix, o normalizador fornece o ID autoritativo do pagamento. O crédito e um recibo `credito_pix:<id>` em `EventoMercadoPagoRecebido` são gravados na mesma transação serializável. A chave primária desse recibo evita novo crédito por outra entrega, consulta ou contingência. Recibos de webhook já processados e o último crédito conhecido do polling anterior são reconhecidos. A mudança usa a tabela existente e não exige migração; não recalcula nem reduz créditos históricos.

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

Há um timer alternativo em `infra/agendaja-cron/` com intervalo de quinze minutos. Use apenas um agendador recorrente por implantação. O disparo diário configurado na Vercel, isoladamente, não oferece a mesma frequência para lembretes próximos do atendimento. Verifique qual agendador está ativo no ambiente real.

Em 17/10/2026, os logs da Hostinger identificaram chamadas do cron-job.org a cada quinze minutos no domínio `agendaja.hubb7.com`. Na VPS, o timer antigo de cinco minutos ainda chamava `agendaja-three.vercel.app`; esse timer foi desativado, preservando o agendador do domínio atual. Não volte a habilitá-lo sem revisar o destino e evitar sobreposição.

Os arquivos systemd esperam:

- Script `/home/ubuntu/agendaja-cron.sh`, correspondente a `infra/agendaja-cron/cron.sh`.
- Ambiente privado `/home/ubuntu/.config/agendaja-cron.env`, contendo `APP_URL` e `CRON_SECRET`.
- Serviço `agendaja-cron.service` e timer `agendaja-cron.timer`.

Os caminhos e usuário são específicos da configuração existente; revise antes de instalar em outro servidor. Após instalação autorizada, confira `systemctl status agendaja-cron.timer` e `journalctl -u agendaja-cron.service`. Não imprima o arquivo privado de ambiente.

### Economia do Neon quando não há tarefas

`CRON_CACHE_DIR` habilita uma espera em disco privado compartilhado entre **todos os processos da mesma implantação no mesmo host**. Deixe vazio em ambientes serverless ou com discos separados. A pasta deve ficar fora de `public/`, ser gravável pelo usuário da aplicação e usar o mesmo caminho em todos os processos. O cache é separado por conexão de banco; trocar a URL não reutiliza a espera do banco anterior.

O cron continua autenticado e pode ser chamado a cada 15 minutos. Depois de processar as filas, registra o primeiro prazo pendente de notificação, mensagem WhatsApp ou pagamento. Até esse prazo, retorna HTTP 200 com `executado: false`, `motivo: SEM_TRABALHO_PREVISTO` e `proximaVerificacaoEm`, sem conectar ao PostgreSQL. A espera nunca ultrapassa uma hora desde a conferência anterior, preservando uma varredura de recuperação e limpeza. Ela não agenda entrega sozinha: mantenha o agendador externo ativo.

As transações do ciclo de reservas e as gravações de saídas WhatsApp invalidam a espera após persistir. Um marcador compartilhado de geração impede que um cron concorrente sobrescreva essa invalidação com um resultado antigo. Novos escritores dessas filas devem invalidar a espera depois do commit. Alterações diretas via SQL ou scripts externos não publicam esse sinal e podem aguardar a conferência de até uma hora. A expiração de uma reserva continua sendo aplicada também no fluxo de consulta da própria reserva.

Sem a variável, sem arquivo válido ou com falha de leitura/gravação, o processamento normal continua. Erros são registrados como `cron_cache_*`; uma falha de invalidação tenta remover a espera anterior. Não habilite a otimização se os processos não compartilham armazenamento ou se a pasta apresenta erros de permissão/espaço.

Estimativa, com compute constante em 0,25 CU e cinco minutos ativos por despertar: consultas a cada 15 minutos representam cerca de 60 CU-hrs em 30 dias; uma conferência por hora no cenário sem tarefas representa cerca de 15 CU-hrs. São estimativas do cron ocioso, não limites do consumo total. Filas devidas, acessos reais, duração do processamento e autoscaling mudam o resultado.

## Evolution na VPS

`infra/evolution-watchdog/` contém o watchdog e o timer. O script verifica `http://127.0.0.1:8080/` e pode reiniciar `evolution-api` via Docker Compose em `/home/ubuntu/evolution-api`. A unidade executa `/home/ubuntu/watchdog.sh` como usuário `ubuntu`.

A recuperação está em [scripts/operacao](../scripts/README.md). Essa ferramenta provisiona um destino remoto e restaura backups privados; exige revisão do script, confirmação do destino e acesso aos backups. Não faz parte do desenvolvimento local nem do deploy rotineiro do Next.js.

## Diagnóstico

Identifique primeiro o recurso e o ambiente afetados. Consulte logs operacionais e registros persistidos, procurando correlação de evento e estado de entrega. Não apague filas para resolver atraso: isso elimina a possibilidade de reprocessamento.

Na limpeza de 27/09/2026 foram retirados scripts antigos com uma chave Evolution literal. O responsável deve rotacionar a chave exposta e atualizar consumidores; a exclusão de arquivos não revoga credenciais nem elimina o histórico Git.
