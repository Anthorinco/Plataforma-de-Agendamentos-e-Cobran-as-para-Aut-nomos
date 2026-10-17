# Neon: economia e distribuição de dados do AgendaJá

Revisão: 17/10/2026. Implementação de dois projetos com roteamento fixo por profissional, além da economia do cron. A etapa final de ativação deve ser conferida na Hostinger; as regras operacionais estão em [Operação](OPERACAO.md#bancos-por-profissional).

## Distribuição implementada

- `principal`: projeto `mute-heart-11186623`, compute `ep-small-river-b6tjabzz`.
- `secundario`: projeto `solitary-dream-87441328`, compute `ep-small-math-b6lcfsqb`.
- Ambos no plano Free, PostgreSQL 18, região AWS São Paulo. O secundário recebeu as mesmas 14 migrações, incluindo a restrição de sobreposição de reservas.
- Os profissionais anteriores continuam no principal. Um profissional novo é atribuído ao banco com menos profissionais registrados; a atribuição é persistida e não muda quando outro banco é adicionado.
- Perfil, assinatura, equipe, serviços, reservas e filas permanecem no mesmo banco. O Prisma usa contexto assíncrono isolado por operação e até cinco conexões por pool de banco/processo.

O registro SQLite privado na Hostinger guarda localizações, tokens de reservas, instâncias WhatsApp, referências de assinaturas e IDs de avaliações. O catálogo público e o sitemap usam uma projeção local, evitando consultar todos os Neons por visita. Os contadores de proteção pública também são compartilhados nesse registro, para que trocar de banco não multiplique o limite por origem.

Gravações relevantes deixam uma pendência durável antes da consulta ao Neon e atualizam as projeções após a transação. O cron reconcilia pendências e refaz uma conferência completa por hora. Uma interrupção entre commit e atualização do índice pode exigir recuperação no próximo cron; o mapa não é uma transação distribuída entre SQLite e PostgreSQL. Claims de endereço com resultado de gravação ambíguo são conservados, em vez de permitir dois donos em bancos diferentes.

O mecanismo pressupõe os processos da implantação no mesmo host e um disco privado persistente compartilhado. Não habilitar em funções serverless ou em várias máquinas com discos independentes. A cópia consistente `registro.sqlite.backup.sqlite` é atualizada pelo cron; dados e índices devem fazer parte do backup operacional da hospedagem.

## Economia implementada

O cron externo identificado nos logs da Hostinger é o cron-job.org, chamando `/api/cron/lembretes` a cada 15 minutos. A rota agora pode aguardar o próximo prazo sem abrir conexão com o Neon. A configuração e os limites da espera compartilhada estão em [Operação](OPERACAO.md#economia-do-neon-quando-não-há-tarefas).

No cenário ocioso, a conferência passa de quatro para uma por hora. Mantendo 0,25 CU e cinco minutos ativos por conferência, o cálculo para 30 dias é `24 × 30 × 5/60 × 0,25 = 15 CU-hrs`, frente a cerca de 60 anteriores. A economia estimada é 75% do cron ocioso. Não representa redução garantida de 75% do consumo total. Trabalho pendente, usuários, autoscaling e duração das consultas alteram o resultado.

O processamento de lembretes continua na fila persistente. Novas transações de reservas e saídas WhatsApp invalidam a espera; nenhuma notificação é descartada para economizar. A varredura de segurança é horária. Modificações feitas diretamente no banco por ferramentas externas podem esperar essa conferência.

## Limites publicados do Free

| Recurso | Limite publicado |
| --- | --- |
| Projetos | 100 por organização Free; considerar os já existentes |
| Compute mensal | 100 CU-hrs por projeto |
| Capacidade de um compute | Até 2 CU, conforme autoscaling |
| PostgreSQL | 1 GB por projeto e 20 GB somados na conta |
| Transferência pública | 5 GB por projeto/mês |
| Branches | 10 por projeto; compartilham a franquia do projeto |
| Suspensão ociosa | Após cinco minutos |

Ao esgotar compute ou transferência, o compute é suspenso até o próximo período ou upgrade. O Free não oferece SLA. Os limites foram conferidos na [documentação de planos](https://neon.com/docs/introduction/plans) e no [pricing](https://neon.com/pricing); o painel da conta deve ser conferido antes de provisionar.

CU é capacidade; CU-hrs é capacidade multiplicada pelo tempo. Cem CU-hrs permitem 400 horas em 0,25 CU ou 50 horas em 2 CU. Não significam cem servidores nem cem usuários. Cem projetos poderiam somar aritmeticamente 10.000 CU-hrs mensais, mas nenhuma franquia é transferível entre projetos. Um projeto esgotado continua indisponível mesmo que outro tenha saldo. O teto total de armazenamento também impede tratar isso como cem bancos de 1 GB disponíveis simultaneamente.

O limite publicado de projetos não prova que um único produto consiga usar todos com eficiência. Para o AgendaJá, o número útil depende da distribuição dos profissionais, dos dados e dos horários de atividade. Não há medição que permita prometer uma quantidade de usuários simultâneos.

## Arquitetura indicada para este projeto

Distribuir **profissionais inteiros**, com equipe, agenda, reservas, assinatura e filas relacionadas, entre projetos independentes. Cada profissional deve permanecer no mesmo banco em todas as requisições. Isso mantém as transações e as restrições de conflito de horários dentro de um PostgreSQL.

Exemplo inicial: grupo de profissionais A no Neon A e grupo B no Neon B. Um mapa persistente de `perfilProfissionalId/slug → shardId` escolhe o banco antes da consulta. As credenciais ficam no servidor. Adicionar um projeto não pode simplesmente mudar um cálculo `hash % quantidade`, pois os dados dos profissionais existentes não se movem junto com o cálculo.

O roteamento está em `src/compartilhado/{config-bancos,contexto-banco,registro-bancos,indices-bancos,roteamento-bancos}.ts`. A seleção assíncrona do Prisma foi aplicada aos consumidores. A implementação cobre:

1. Um cadastro durável de localização dos profissionais, fora dos computes que precisam dormir, na pasta privada compartilhada da Hostinger.
2. Seleção explícita do cliente Prisma por profissional, mantendo o destino durante toda a transação; pools pequenos e limitados para evitar abrir conexões para todos os projetos.
3. Índices de localização para webhooks do Mercado Pago, Clerk e instâncias WhatsApp. Os eventos precisam encontrar o banco correto sem varrer todos.
4. Um catálogo público e um índice das reservas do cliente que evitem consultar todos os bancos em `/profissionais` e na área do cliente. Um cliente pode reservar com profissionais de vários projetos.
5. Um único cron externo que percorre os destinos configurados, com cache, prazos e tratamento de falha independentes por banco. Um destino com falha não impede a tentativa dos demais.
6. Migrações versionadas, backup, observabilidade e validação de integridade em cada projeto. Mover um profissional exige bloquear suas gravações, copiar todas as relações, conferir e só então trocar seu destino.

Isso é particionamento por cliente/profissional, conhecido como sharding. O balanceamento HTTP da aplicação é um problema separado. Nenhum profissional anterior foi repartido ou transferido automaticamente.

## Alternativas avaliadas

| Alternativa | Resultado para o objetivo |
| --- | --- |
| Sortear entre duas cópias graváveis | Rejeitada: os dados divergem e o mesmo horário pode ser reservado nos dois bancos. |
| Branches extras no projeto atual | Isolam versões dos dados; não acrescentam franquia independente. |
| Réplicas de leitura | Podem ajudar leituras, mas compartilham a franquia do projeto e não recebem as escritas da agenda. |
| Replicação lógica contínua entre projetos | Contrária à economia: um subscriber conectado mantém o publisher ativo. |
| Profissionais distintos em projetos distintos | Viável como evolução, após preparar roteamento e índices globais. |

O comportamento das réplicas está descrito em [Read replicas](https://neon.com/docs/introduction/read-replicas). A [documentação de replicação lógica](https://neon.com/docs/guides/logical-replication-neon) informa que o publisher não suspende enquanto o subscriber estiver conectado. Em 0,25 CU, 30 dias continuamente ativos representam aproximadamente 180 CU-hrs só no publisher, acima de sua franquia gratuita. Replicar também gera tráfego e não fornece coordenação automática de escritas concorrentes.

## Sequência recomendada e decisão de upgrade

O piloto usa dois projetos. As verificações incluíram contexto concorrente isolado, atribuição estável, proteção global por origem, webhooks existentes e rejeição de reservas sobrepostas nos dois PostgreSQL reais, com rollback. Um rascunho descartável no secundário validou o cadastro, a consulta do próprio perfil, a localização/consulta de uma reserva e a exclusão; a autenticação desse teste foi simulada e não houve envio de notificações. Não foi repetido o teste de carga de cem usuários. Só adicionar outro projeto quando o consumo e a operação justificarem isso.

Como margem operacional proposta, revisar a arquitetura antes de um projeto ultrapassar 70–80 CU-hrs projetadas no mês, aproximar-se de 0,8 GB ou de 4 GB de transferência. Esses são alertas sugeridos, não limites do Neon. Também revisar se houver fila atrasando, erros de conexão, latência sustentada ou compute frequentemente no máximo. Um único profissional muito movimentado não pode ser dividido por sorteio sem redesenhar suas garantias de agenda.

Comparar o custo de operar vários bancos com o Launch antes de expandir muito. O [pricing atual](https://neon.com/pricing) informa US$ 0,106/CU-hr e US$ 0,35/GB-mês de armazenamento. Exemplos calculados: 15 CU-hrs custariam US$ 1,59 de compute, 60 custariam US$ 6,36 e 180 custariam US$ 19,08, além dos demais recursos e tributos aplicáveis. O Launch cobra o uso, não apenas o excedente das cem horas do Free. Nenhum plano pago foi contratado neste trabalho.

Conclusão técnica: o teto publicado é cem projetos Free por organização; a implementação começa com dois. Não há evidência que sustente configurar cem agora nem prever quando os servidores ficariam sobrecarregados apenas pela franquia de CU-hrs. O piloto não transfere a franquia de um projeto para outro e não implementa failover automático de um profissional para um banco vazio.
