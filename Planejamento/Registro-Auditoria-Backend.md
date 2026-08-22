# Registro de auditoria do backend

Este arquivo é o controle contínuo. Cada linha deve apontar para evidência e teste observáveis.

| ID | Risco | Evidência | Correção | Teste | Status | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| BACK-001 | Webhook do WhatsApp sem autenticação | Rota antiga aceitava corpo amplo e devolvia `200` em falha | Bearer exclusivo por instância, limite de 256 KB e Zod | Unitários de status, autenticação e payload | Concluído em código; Evolution real pendente | `5b12df4` |
| BACK-002 | Instância sem vínculo exclusivo | Uso anterior de `findFirst` | `IntegracaoWhatsApp` única por profissional e instância | Unitários de isolamento e constraints na migração | Implementado; constraint aguarda PostgreSQL | `727aed4`, `5b12df4` |
| BACK-003 | Transições concorrentes de reserva | Leitura seguida de atualização | Ciclo transacional, update condicional, exclusão de sobreposição e histórico imutável | Suíte real de concorrência criada | Implementado; execução PostgreSQL bloqueada sem Docker | `727aed4`, `f257512` |
| BACK-004 | Schema sem migração | Diferença entre migrações e schema | Cinco migrações incrementais e script de comparação/restore | `npm run test:integracao` | Implementado; gate bloqueado sem Docker | `727aed4` |
| BACK-005 | Segredos em exemplos/documentos | Valores anteriores com aparência real | Exemplos sanitizados e scanner local | `npm run secrets:scan` | Parcial; scanner passou, rotação e histórico são externos | `f5b118f` |
| BACK-006 | Google oculto, mas ativo | Callback e campos existiam fora da tela | Runtime, esquema e variáveis removidos | Busca de código e navegador | Concluído localmente | `f5b118f`, `5b12df4` |
| BACK-007 | Replay/out-of-order do Stripe | Ausência de IDs persistidos | Inbox com lease e relógio por assinatura; evento ocupado retorna `503` | Unitários de replay, retomada e ordem | Concluído localmente | `470c683` |
| BACK-008 | Sucesso simulado de fornecedores | Fallback automático | Simulação explícita somente em desenvolvimento; produção falha fechada | Unitários de configuração Resend, Evolution e Turnstile | Concluído localmente | `5b12df4`, `470c683` |
| BACK-009 | Rate limit não atômico | Contagem e gravação separadas | `INSERT ... ON CONFLICT ... RETURNING` e origem em HMAC | Unitários; rajada real criada na suíte PostgreSQL | Implementado; concorrência real aguarda Docker | `727aed4`, `470c683` |
| BACK-010 | CVE transitiva do Prisma | `prisma@7.9.1 -> @prisma/config@7.9.1 -> deepmerge-ts@7.1.5` | Não aplicar downgrade principal automático; acompanhar versão corrigida | `npm audit --omit=dev` em 2026-08-21 | Exceção temporária até 2026-09-21 | documentação |
| BACK-011 | Resposta do bot poderia se perder ou repetir regra de negócio | Chamada externa acoplada ao processamento | Caixa de saída no PostgreSQL, lease, três tentativas e sessão/evento/resposta atômicos | Unitários de falha e repetição | Concluído localmente | `727aed4`, `5b12df4` |
| BACK-012 | Cron diário não garante WhatsApp exatamente 24 horas antes | Limite do agendamento barato escolhido | E-mail pré-agendado exatamente; WhatsApp no primeiro cron devido e nunca depois do atendimento | Unitários de data, canais e atraso | Limitação aceita para o piloto; medir no rollout | `470c683` |

## Exceção temporária de dependência

Em 2026-08-21, `npm audit --omit=dev` informou três entradas de severidade alta que representam a mesma cadeia transitiva. O advisory é `GHSA-ggr8-5vv4-36mx`, sobre esgotamento de pilha ao mesclar grafos recursivos. O caminho atual chega por ferramentas do Prisma; não foi demonstrada entrada pública do AgendaJá alcançando essa operação.

O reparo automático sugerido pelo npm troca Prisma 7.9.1 por Prisma 6.12.0. Esse downgrade principal não será aplicado sem um teste de compatibilidade, pois mudaria o contrato do cliente e das migrações. A exceção deve ser revisada até 2026-09-21 ou antes, caso o Prisma publique uma versão corrigida.

## Bloqueios que não podem ser resolvidos apenas no repositório

- Docker não está instalado neste ambiente. Por isso, migração vazia, atualização das duas migrações antigas, comparação final, backup/restore e concorrência real ainda precisam executar em outra máquina.
- Rotação das chaves, limpeza do histórico Git, Named Tunnel, Cloudflare Access e endurecimento da VPS exigem acesso aos respectivos painéis e infraestrutura.
- QR Code e fluxo real da Evolution exigem uma instância de teste e uma sessão autenticada do profissional.

## Última validação local

Executada em 2026-08-21 com Node.js 24.19.0:

- instalação limpa com `npm ci`: aprovada;
- `npm run check`: aprovado, incluindo lint, TypeScript, Prisma, 31 arquivos/134 testes unitários e build Next.js;
- `npm run test:e2e`: 12 testes aprovados e 3 pulados por dependerem de sessão Clerk ou Evolution real;
- `npm run secrets:scan`: aprovado;
- `git diff --check`: aprovado;
- `npm run test:integracao`: iniciado, mas não chegou aos testes porque o comando `docker` não existe neste ambiente;
- `npm audit --omit=dev`: terminou com código 1 exclusivamente pela cadeia transitiva registrada em BACK-010.
