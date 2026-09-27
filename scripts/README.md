# Ferramentas do projeto

Execute verificações npm a partir da raiz do projeto.

| Caminho | Finalidade |
| --- | --- |
| `verificar-segredos.mjs` | Scanner de padrões conhecidos, via `npm run secrets:scan`; não garante ausência de todo tipo de segredo. |
| `testar-integracao.mjs` | Migrações e testes em bancos PostgreSQL descartáveis Docker, via `npm run test:integracao`. |
| `benchmarks/teste-de-fogo-bench.ts` | Benchmark local de funções; não é teste de carga da aplicação publicada. |
| `operacao/restaurar-vps-evolution.sh` | Recuperação/provisionamento remoto Evolution, com backups em `.keys/backups/`. |

O benchmark TypeScript depende de um executor que resolva os imports existentes; o projeto não fornece comando npm nem executor dedicado para ele. Sua preservação não implica execução validada.

O script de recuperação aceita destino SSH e chave opcional. Revise o arquivo antes do uso: altera configurações do servidor, instala componentes e restaura dados. Foi preservado como ferramenta operacional, não foi executado na reorganização. Os backups e as chaves são privados e não devem ser versionados.

Os scripts antigos de carga remota com alvo e credenciais fixos foram removidos, junto de `bench_stress.py`, usado somente por um deles. Novas ferramentas remotas devem receber configuração do ambiente e documentar os efeitos antes da execução.
