# Ferramentas do projeto

Execute verificações npm a partir da raiz do projeto.

| Caminho | Finalidade |
| --- | --- |
| `qualidade/verificar-segredos.mjs` | Scanner de padrões conhecidos, via `npm run secrets:scan`; não garante ausência de todo tipo de segredo. |
| `qualidade/testar-integracao.mjs` | Migrações e testes em bancos PostgreSQL descartáveis Docker, via `npm run test:integracao`. |
| `benchmarks/teste-de-fogo-bench.ts` | Benchmark local de funções; não é teste de carga da aplicação publicada. |
| `operacao/restaurar-vps-evolution.sh` | Recuperação/provisionamento remoto Evolution, com backups em `.keys/backups/`. |
| `operacao/migrar-bancos.mjs` | Aplica `prisma migrate deploy` em todos os bancos configurados, usando conexões diretas. |

`qualidade/` reúne verificações do código e do banco de teste; `benchmarks/` reúne medições locais; `operacao/` reúne ferramentas que atuam em ambientes externos. Os comandos npm mantêm seus nomes. O runner de integração resolve `docker-compose.test.yml`, `vitest.integracao.config.ts` e `prisma/` a partir da raiz do projeto.

O benchmark TypeScript depende de um executor que resolva os imports existentes; o projeto não fornece comando npm nem executor dedicado para ele. Sua preservação não implica execução validada.

O script de recuperação aceita destino SSH e chave opcional. Antes de executá-lo:

1. Verifique a fingerprint SSH da VPS por um canal independente e grave a chave conferida em `.keys/known_hosts`. O script recusa hosts desconhecidos.
2. Crie `.keys/evolution-restore.env` com `EVOLUTION_POSTGRES_PASSWORD`, `EVOLUTION_API_KEY`, `CLOUDFLARED_TUNNEL_TOKEN` e `EVOLUTION_SERVER_URL`; aplique `chmod 600`. A senha PostgreSQL deve conter apenas letras, números, `_` ou `-` para formar uma URI válida. Os caminhos podem ser alterados por `EVOLUTION_RESTORE_SECRETS_FILE` e `EVOLUTION_RESTORE_KNOWN_HOSTS`.
3. Rotacione as credenciais e o token que já estiveram no histórico Git e atualize os consumidores antes da restauração. Apagar os literais do arquivo atual não os remove de clones ou commits antigos.

Revise o arquivo antes do uso: ele altera configurações do servidor, instala componentes e restaura dados. Os backups, as chaves e o arquivo de segredos são privados e não devem ser versionados.

Os scripts antigos de carga remota com alvo e credenciais fixos foram removidos, junto de `bench_stress.py`, usado somente por um deles. Novas ferramentas remotas devem receber configuração do ambiente e documentar os efeitos antes da execução.
