# Plano completo de resolução dos bugs e erros da auditoria

> Documento de execução baseado em `Catalogo-Bugs-e-Erros-Auditoria.md`.
>
> Data da conferência complementar: 27 de agosto de 2026.
>
> Objetivo: permitir que cada item seja corrigido, testado, colocado em produção e encerrado sem depender de suposições ou decisões não registradas.

---

## 1. O que este documento faz

O catálogo original registrou 17 ocorrências. Este documento transforma essas ocorrências em um plano de trabalho executável.

Para cada item, este plano informa:

- o que realmente acontece no código atual;
- se o item é um bug, uma configuração incompleta, uma validação pendente ou um falso positivo;
- a causa que deve ser tratada;
- os arquivos que devem mudar;
- a ordem exata das alterações;
- o teste que precisa demonstrar o problema antes da correção;
- os testes que precisam passar depois da correção;
- o critério objetivo para considerar o item encerrado;
- como desfazer a mudança com segurança se algo der errado.

O texto do catálogo foi tratado como fonte de dados da auditoria, não como uma ordem automática para alterar o projeto. Isso é importante porque a conferência no código atual mostrou que algumas conclusões do catálogo ficaram desatualizadas ou atribuíram a causa ao lugar errado.

### 1.1 O que este documento não autoriza

Este plano não autoriza, por si só:

- alterar o banco de produção sem uma cópia restaurável;
- colocar chaves ou senhas reais em arquivos versionados;
- habilitar o bot do WhatsApp antes dos testes reais da Evolution;
- flexibilizar controles de segurança para “fazer funcionar”;
- apagar dados antigos sem retenção e conferência;
- declarar o sistema pronto para produção apenas porque os testes locais passaram.

---

## 2. Vocabulário simples usado no plano

| Termo | Significado neste documento |
|---|---|
| **Causa raiz** | O motivo verdadeiro do problema, e não apenas a mensagem de erro que aparece. |
| **Reprodução** | Um passo ou teste que faz o problema aparecer de forma controlada. |
| **Regressão** | Quando uma correção futura faz um problema antigo voltar. |
| **Critério de aceite** | Condição verificável que precisa ser verdadeira para encerrar o item. |
| **Rollback** | Caminho seguro para voltar ao estado anterior se a mudança falhar. |
| **Migração** | Arquivo que modifica a estrutura do banco de dados de forma registrada e repetível. |
| **Drift do banco** | Diferença entre a estrutura real do banco, o schema do Prisma e o histórico de migrações. |
| **Branch do Neon** | Cópia isolada do banco usada para ensaiar uma mudança sem arriscar o banco principal. |
| **Backfill** | Preenchimento de uma estrutura nova usando dados que já existiam. |
| **CSP** | Política enviada ao navegador para limitar de onde scripts, imagens, frames e conexões podem ser carregados. |
| **Soft 404** | Página inexistente que mostra uma mensagem de “não encontrado”, mas responde incorretamente com HTTP 200. |
| **Idempotência** | Garantia de que repetir a mesma solicitação não cria o mesmo efeito duas vezes. |
| **Gate** | Verificação obrigatória que precisa passar antes de avançar. |

---

## 3. Reclassificação dos 17 itens após conferir o projeto atual

Esta tabela evita que uma descrição antiga seja implementada literalmente e cause outra falha.

| ID | Situação confirmada em 27/08/2026 | Tratamento correto |
|---|---|---|
| **BUG-01** | Confirmado no Neon: `HistoricoReserva` não existe. | Reconciliar o banco com backfill e validação. |
| **BUG-02** | Confirmado no Neon: `EntregaNotificacao` não existe. | Reconciliar o banco preservando notificações antigas. |
| **BUG-03** | Falso positivo para o Next.js 16.3.0 instalado. Nessa versão, `retry` é uma propriedade válida e recomendada. | Manter `retry` e adicionar teste de regressão. Não trocar por `reset`. |
| **BUG-04** | A proteção já existe no código e em uma migração, mas não está ativa no Neon. | Aplicar a proteção do banco e executar teste concorrente real. |
| **BUG-05** | O motivo atribuído ao `new PrismaPg({ connectionString })` está incorreto. O adaptador já cria um pool. O ponto suspeito é o `Promise.all` dentro de uma transação interativa. | Capturar o rastreamento da depreciação e serializar as consultas dentro da transação. |
| **BUG-06** | Confirmado: a CSP manual não está alinhada ao Clerk. | Centralizar a CSP no `clerkMiddleware`, começar em modo relatório e só depois bloquear. |
| **BUG-07** | O código e `.env.example` estão corretos; o `.env` local está incompleto e contém nomes antigos. | Corrigir os ambientes sem versionar segredos e validar a Evolution real antes de habilitar o bot. |
| **BUG-08** | Não é defeito: o projeto fixa Node 24 de propósito. A máquina estava usando Node 26. | Alinhar máquina, CI e hospedagem ao Node 24; manter a trava. |
| **BUG-09** | Confirmado, com uma sutileza: `notFound()` depois do início do streaming ainda pode responder 200. | Verificar a existência antes do streaming e então chamar `notFound()`. |
| **BUG-10** | Existe uma falha de acesso no celular, mas adicionar uma sexta aba prejudicaria a navegação aprovada de cinco itens. | Criar um atalho claro em “Perfil” e manter a barra inferior com cinco itens. |
| **BUG-11** | A validação atual é segura; o erro ocorre quando a origem configurada difere da origem usada no navegador. | Usar uma origem canônica e deixar o servidor construir as URLs do Stripe. |
| **BUG-12** | Confirmado: o sistema mistura tempo de atendimento com o intervalo reservado depois dele. | Criar dois conceitos e usar cada um no lugar correto. |
| **BUG-13** | Confirmado: `createRouteMatcher` deve sair. Removê-lo sem proteger cada recurso seria inseguro. | Colocar proteção explícita nas páginas e ações privadas; depois simplificar o proxy. |
| **BUG-14** | O código atual já abre `about:blank` antes da operação assíncrona e possui fallback. A descrição do catálogo está desatualizada. | Manter o padrão, extrair um helper se necessário e validar popup permitido/bloqueado. |
| **BUG-15** | Há somente diretórios locais vazios; eles nem são versionados pelo Git. | Remover com `rmdir` e confirmar que Google Agenda continua fora do MVP. |
| **BUG-16** | Não se aplica ao runtime atual: o projeto usa Evolution, não Meta Cloud API. | Não criar `GET hub.challenge`; manter GET como método não permitido e testar isso. |
| **BUG-17** | Confirmado como bloqueio de produção: `onboarding@resend.dev` não serve para destinatários gerais. | Verificar um domínio próprio no Resend e impedir esse remetente em produção. |

### 3.1 Contagem final por tipo de trabalho

- **Correção de banco/código necessária:** BUG-01, BUG-02, BUG-04, BUG-06, BUG-09, BUG-12, BUG-13 e BUG-17.
- **Configuração operacional necessária:** BUG-07, BUG-08 e BUG-11.
- **Diagnóstico dirigido antes de alterar:** BUG-05.
- **Ajuste de acesso/experiência:** BUG-10.
- **Teste ou limpeza, sem a correção sugerida no catálogo:** BUG-03, BUG-14, BUG-15 e BUG-16.

---

## 4. Estado real encontrado no banco Neon

> Atenção: esta é uma fotografia somente leitura feita em 27/08/2026. Antes de executar o plano, repita as consultas porque o banco pode ter mudado.

### 4.1 Histórico de migrações

O comando abaixo encontrou sete migrações no projeto e cinco pendentes no banco:

```bash
npx prisma migrate status
```

Migrações pendentes:

1. `20260821194000_alinhar_schema_base`
2. `20260821195000_controle_operacional_backend`
3. `20260821200000_proteger_concorrencia_reservas`
4. `20260821201000_recuperar_notificacao_denuncia`
5. `20260821202000_saida_whatsapp_confiavel`

O banco, porém, já contém partes dessas mudanças fora do histórico de migrações. Por isso, executar `prisma migrate deploy` diretamente no banco principal pode tentar criar tipos, tabelas ou índices que já existem e falhar no meio do processo.

### 4.2 Diferenças importantes

O comando abaixo terminou com código 2, que significa que ainda há diferença entre o banco e `prisma/schema.prisma`:

```bash
npx prisma migrate diff \
  --from-config-datasource \
  --to-schema prisma/schema.prisma \
  --exit-code
```

Principais diferenças encontradas:

- faltam `AtorTransicaoReserva`, `HistoricoReserva` e `EntregaNotificacao`;
- ainda existem estruturas antigas como `EnvioPublico`, `IntegracaoGoogleAgenda`, `LimiteTentativasPublico` e `MensagemProcessadaWhatsApp`;
- já existem algumas estruturas novas de WhatsApp e controle público, apesar de as migrações correspondentes continuarem pendentes;
- a extensão `btree_gist`, a constraint contra sobreposição e o gatilho de histórico imutável ainda não existem.

### 4.3 Contagens verificadas sem ler dados pessoais

| Estrutura | Quantidade encontrada |
|---|---:|
| `Reserva` | 1 |
| `HistoricoReserva` | tabela ausente |
| `NotificacaoReserva` | 0 |
| `EntregaNotificacao` | tabela ausente |
| `EnvioPublico` | 16 |
| `IntegracaoGoogleAgenda` | 0 |
| `LimiteTentativasPublico` | 0 |
| `MensagemProcessadaWhatsApp` | 159 |
| `SessaoWhatsApp` | 0 |
| `IntegracaoWhatsApp` | 0 |
| `EventoWhatsAppRecebido` | 0 |
| `EntregaMensagemWhatsApp` | 0 |
| `DenunciaAvaliacao` | 0 |
| `ContadorLimitePublico` | 9 |
| Pares de reservas ativas sobrepostas | 0 |

O dado mais sensível para a migração é `MensagemProcessadaWhatsApp`: há 159 registros em uma tabela que a migração `20260821194000_alinhar_schema_base` pretende remover. A cópia de segurança precisa preservar esses registros até o aceite final.

---

## 5. Regras obrigatórias antes de começar

### 5.1 Segurança do código e dos dados

- [ ] Criar uma branch Git específica para a correção.
- [ ] Não misturar mudanças pessoais que já estejam no diretório de trabalho.
- [ ] Nunca copiar valores de `.env` para commits, logs, issues ou este documento.
- [ ] Confirmar que `.env` e os arquivos de autenticação do Playwright permanecem ignorados pelo Git.
- [ ] Não usar `prisma db push`, `prisma migrate dev` ou `prisma migrate reset` contra Neon de produção.
- [ ] Não editar manualmente a tabela `_prisma_migrations`.
- [ ] Não marcar uma migração como aplicada antes de comprovar que todos os efeitos dela existem no banco.
- [ ] Não habilitar `WHATSAPP_BOT_ENABLED=true` antes dos gates reais da Evolution.
- [ ] Não promover a CSP para modo bloqueante antes de validar Clerk, Stripe, Turnstile, Sentry e todas as páginas.

### 5.2 Ambiente de execução

O projeto suporta Node 24.x. Antes de qualquer validação:

```bash
nvm install 24
nvm use
node --version
npm --version
```

O primeiro comando pode ser pulado se o Node 24 já estiver instalado. `node --version` precisa começar com `v24.`.

### 5.3 Linha de base antes das correções

Salvar os resultados destes comandos como evidência da branch:

```bash
git status --short --branch
npm run secrets:scan
npm run lint
npm run typecheck
npm run prisma:validate
npm run test
```

Se algum comando já falhar antes das mudanças, registrar:

1. o comando exato;
2. a mensagem completa;
3. o arquivo envolvido;
4. se a falha pertence ou não a um dos 17 itens.

Não esconder uma falha pré-existente fazendo mudanças sem relação com este plano.

---

## 6. Ordem obrigatória de execução

A ordem abaixo reduz risco e evita testar uma camada sobre uma fundação quebrada.

| Fase | Itens | Resultado necessário antes de avançar |
|---|---|---|
| **0. Preparação** | BUG-08 e linha de base | Tudo roda em Node 24 e as falhas iniciais estão registradas. |
| **1. Banco principal** | BUG-01, BUG-02 e BUG-04 | Migrações reconciliadas, dados preservados, histórico e proteção concorrente ativos. |
| **2. Autenticação e navegador** | BUG-13 e BUG-06 | Recursos privados protegidos e uma única CSP compatível com Clerk em modo relatório. |
| **3. Correções da aplicação** | BUG-05, BUG-09, BUG-11 e BUG-12 | Warning explicado, HTTP correto, Stripe seguro e duração sem ambiguidade. |
| **4. Experiência pública/mobile** | BUG-03, BUG-10 e BUG-14 | Recuperação testada, integrações acessíveis no celular e WhatsApp com fallback. |
| **5. Integrações externas** | BUG-07, BUG-17, BUG-15 e BUG-16 | Evolution e Resend validados; itens fora do MVP removidos ou encerrados. |
| **6. Homologação** | todos | Gates locais, banco, navegador e fornecedores externos concluídos. |

### 6.1 Dependências que não podem ser invertidas

- BUG-01 e BUG-02 precisam ser resolvidos antes de validar reservas e lembretes reais.
- BUG-04 depende da mesma reconciliação de banco de BUG-01 e BUG-02.
- BUG-13 deve ser implementado antes de retirar a proteção de rota do proxy.
- BUG-06 e BUG-13 devem ser feitos na mesma sequência porque ambos alteram `src/proxy.ts`.
- BUG-12 precisa atualizar cálculo, contrato, interface e testes no mesmo commit; uma mudança parcial pode voltar a permitir horários errados.
- BUG-07 só pode ativar o bot depois que as tabelas e garantias de banco do WhatsApp estiverem corretas.
- BUG-17 só pode ser encerrado depois de um envio real para destinatários fora da conta proprietária do Resend.

---

## 7. Runbook único para recuperar o banco

Este runbook é compartilhado por BUG-01, BUG-02 e BUG-04. Executá-lo uma única vez, fechando os três itens com evidências separadas.

### 7.1 Por que `migrate deploy` direto não é seguro agora

As cinco migrações aparecem como pendentes, mas partes delas já estão no banco. Portanto há três fontes de verdade que não concordam:

1. `prisma/schema.prisma` descreve o destino desejado;
2. os cinco arquivos SQL descrevem como uma base normal deveria chegar ao destino;
3. o Neon contém um estado intermediário que não foi registrado corretamente.

O caminho seguro é ensaiar uma reconciliação para esse estado específico, validar o resultado em uma branch do Neon e somente então repetir o mesmo roteiro no banco principal.

### 7.2 Janela de manutenção

Antes de qualquer escrita no banco principal:

- [ ] Bloquear temporariamente novas reservas.
- [ ] Pausar o cron de lembretes.
- [ ] Desabilitar webhooks de Stripe e Evolution ou direcioná-los para fila segura.
- [ ] Confirmar `WHATSAPP_BOT_ENABLED=false`.
- [ ] Registrar horário de início, responsável e canal de comunicação.
- [ ] Informar uma janela prevista e um ponto de desistência.

O bloqueio precisa continuar até o smoke test final. Caso contrário, dados podem ser criados entre o backup e a alteração.

### 7.3 Cópia restaurável

No painel do Neon:

1. criar uma branch a partir do banco principal imediatamente antes da manutenção;
2. nome sugerido: `backup-antes-reconciliacao-20260827`;
3. criar outra branch para ensaio, por exemplo `ensaio-reconciliacao-20260827`;
4. confirmar que a branch de backup abre e que as contagens principais coincidem;
5. manter a branch de backup por sete dias após o aceite em produção;
6. depois dos sete dias, apagar somente com aprovação do responsável pelo produto.

Além da branch, exportar a tabela antiga `MensagemProcessadaWhatsApp` para armazenamento privado e criptografado, registrar a contagem de 159 linhas e a soma de verificação do arquivo. Não colocar esse arquivo no repositório.

### 7.4 Repetir o diagnóstico na branch de ensaio

Apontar `DATABASE_URL` e `DIRECT_URL` apenas para a branch de ensaio e executar:

```bash
npx prisma migrate status
npx prisma migrate diff \
  --from-config-datasource \
  --to-schema prisma/schema.prisma \
  --exit-code
```

Capturar também os objetos que o Prisma não representa completamente:

```sql
SELECT extname
FROM pg_extension
WHERE extname = 'btree_gist';

SELECT conname, contype
FROM pg_constraint
WHERE conname = 'Reserva_sem_sobreposicao_ativa';

SELECT tgname
FROM pg_trigger
WHERE tgname = 'HistoricoReserva_imutavel'
  AND NOT tgisinternal;
```

### 7.5 Criar um script de reconciliação específico

Criar, durante a implementação, um arquivo versionado com nome claro, por exemplo:

```text
scripts/banco/reconciliar-neon-20260827.sql
```

Esse arquivo precisa:

1. começar com `BEGIN;` e terminar com `COMMIT;`;
2. usar verificações de existência somente onde elas não escondam um erro;
3. parar diante de qualquer inconsistência;
4. reproduzir todos os efeitos ainda ausentes das cinco migrações;
5. preservar dados antigos antes de remover colunas ou tabelas;
6. criar a extensão, constraint e gatilho que não aparecem por completo no schema do Prisma;
7. deixar comentários explicando qual migração cada bloco substitui;
8. nunca conter URL, usuário, senha ou token.

Não usar cegamente o SQL gerado por `prisma migrate diff`. Ele ajuda a listar diferenças, mas não inclui sozinho:

- o backfill da reserva já existente para `HistoricoReserva`;
- a cópia segura das notificações antigas antes da remoção de campos;
- a proteção `EXCLUDE USING GIST` contra reservas sobrepostas;
- o gatilho que torna o histórico imutável;
- a decisão de retenção para tabelas antigas.

### 7.5.1 Checklist de equivalência das cinco migrações

Antes de usar `prisma migrate resolve --applied`, comparar o script de reconciliação com cada item abaixo. “A tabela existe” não basta: colunas, valores de enum, valores padrão, checks, índices e chaves estrangeiras também precisam coincidir.

#### Migração `20260821194000_alinhar_schema_base`

- [ ] `PerfilProfissional.categoria` é `TEXT`, com os valores antigos preservados.
- [ ] O enum antigo `CategoriaProfissional` foi removido somente depois da conversão.
- [ ] Existe `PerfilProfissional_categoria_idx`.
- [ ] Existe `PerfilProfissional_cidade_estado_idx`.
- [ ] A tabela antiga `IntegracaoGoogleAgenda` foi conferida e removida.
- [ ] A coluna antiga `Reserva.googleEventId` foi conferida e removida.
- [ ] `MensagemProcessadaWhatsApp` foi exportada com contagem/checksum antes da remoção.
- [ ] A versão antiga de `SessaoWhatsApp` foi distinguida da tabela nova antes de qualquer remoção.
- [ ] O índice antigo `Reserva_perfilProfissionalId_estado_idx` saiu.
- [ ] Existe `Reserva_perfilProfissionalId_estado_inicio_idx` na ordem correta das colunas.

#### Migração `20260821195000_controle_operacional_backend`

- [ ] `AtorTransicaoReserva` contém exatamente `CLIENTE`, `PROFISSIONAL`, `SISTEMA` e `WHATSAPP`.
- [ ] `CanalNotificacao` contém exatamente `EMAIL` e `WHATSAPP`.
- [ ] `EstadoEntregaNotificacao` contém `PENDENTE`, `PROCESSANDO`, `ENVIADA`, `FALHOU` e `CANCELADA`.
- [ ] `EstadoConexaoWhatsApp` contém `DESCONECTADA`, `AGUARDANDO_QR`, `CONECTADA` e `ERRO`.
- [ ] `EstadoEventoWhatsApp` contém `RECEBIDO`, `PROCESSANDO`, `PROCESSADO` e `FALHOU`.
- [ ] `EstadoEventoStripe` contém `RECEBIDO`, `PROCESSANDO`, `PROCESSADO`, `IGNORADO` e `FALHOU`.
- [ ] `Assinatura` possui `ultimoEventoStripeId` e `ultimoEventoStripeCriadoEm`.
- [ ] `Reserva` possui `chaveIdempotenciaOrigem` e seu índice único.
- [ ] `DenunciaAvaliacao` possui `chaveIdempotencia`, `origemHash`, estado/tentativas de notificação, backfill legado, check de tentativas e índices previstos.
- [ ] `HistoricoReserva` possui tabela, chave primária, backfill, índice cronológico e chave estrangeira `ON DELETE RESTRICT`.
- [ ] `EventoStripeRecebido` possui tabela, valores padrão, check de tentativas e os dois índices de processamento.
- [ ] `EntregaNotificacao` possui tabela, check de tentativas, backfill, unicidade por canal, índice de aquisição e chave estrangeira `ON DELETE CASCADE`.
- [ ] `NotificacaoReserva.chaveIdempotencia` recebeu backfill antes de `NOT NULL`.
- [ ] O índice único antigo de notificação foi substituído pelos índices novos.
- [ ] Campos agregados antigos de `NotificacaoReserva` só foram removidos depois do backfill.
- [ ] `ContadorLimitePublico` possui tabela, check de quantidade, índice único de janela e índice de expiração.
- [ ] Os 16 registros de `EnvioPublico` receberam decisão explícita de migração/retenção antes do `DROP`.
- [ ] `IntegracaoWhatsApp` possui tabela, três índices únicos, índice operacional e chave estrangeira para perfil com cascade.
- [ ] A nova `SessaoWhatsApp` possui tabela, unicidade por integração/telefone, índice de expiração e chave estrangeira com cascade.
- [ ] `EventoWhatsAppRecebido` possui tabela, check de tentativas, unicidade por integração/mensagem, dois índices operacionais e chave estrangeira com cascade.

#### Migração `20260821200000_proteger_concorrencia_reservas`

- [ ] A extensão `btree_gist` existe.
- [ ] A pré-verificação confirma zero sobreposições ativas.
- [ ] A constraint `Reserva_sem_sobreposicao_ativa` usa intervalo `[)` e somente os quatro estados ativos.
- [ ] A função `impedir_mutacao_historico_reserva` existe.
- [ ] O gatilho `HistoricoReserva_imutavel` bloqueia `UPDATE` e `DELETE`, mas não `INSERT`.

#### Migração `20260821201000_recuperar_notificacao_denuncia`

- [ ] `DenunciaAvaliacao.notificacaoBloqueadoAte` existe e permite `NULL`.
- [ ] O índice antigo da fila de denúncia foi removido.
- [ ] Existe `DenunciaAvaliacao_estado_bloqueio_recebida_idx` com as três colunas na ordem prevista.
- [ ] Existe a unicidade de `HistoricoReserva(reservaId, correlacaoId)`.

#### Migração `20260821202000_saida_whatsapp_confiavel`

- [ ] `EntregaMensagemWhatsApp` possui todas as colunas e valores padrão do arquivo original.
- [ ] `tentativas` só aceita valores de 0 a 3.
- [ ] `numeroTelefone` só aceita comprimento de 8 a 20.
- [ ] `texto` só aceita comprimento de 1 a 4096.
- [ ] `chaveIdempotencia` é única.
- [ ] `eventoWhatsAppRecebidoId` é único.
- [ ] Existe o índice por estado, próxima tentativa e bloqueio.
- [ ] As chaves estrangeiras para `IntegracaoWhatsApp` e `EventoWhatsAppRecebido` usam `ON DELETE CASCADE`.

Consulta útil para conferir os membros reais dos enums:

```sql
SELECT tipo.typname AS enum, valor.enumlabel AS membro, valor.enumsortorder AS ordem
FROM pg_type tipo
JOIN pg_enum valor ON valor.enumtypid = tipo.oid
WHERE tipo.typname IN (
  'AtorTransicaoReserva',
  'CanalNotificacao',
  'EstadoEntregaNotificacao',
  'EstadoConexaoWhatsApp',
  'EstadoEventoWhatsApp',
  'EstadoEventoStripe'
)
ORDER BY tipo.typname, valor.enumsortorder;
```

Depois de preencher o checklist, anexar à evidência da implantação:

- saída de `migrate status`;
- saída de `migrate diff`;
- lista de enums;
- lista de colunas por tabela;
- lista de índices e constraints;
- contagens antes/depois;
- checksum do script aplicado;
- identificador da branch de backup.

### 7.6 Backfill obrigatório de histórico

Depois de criar `HistoricoReserva`, toda reserva já existente precisa ganhar um primeiro evento. A lógica deve ser equivalente à migração original:

```sql
INSERT INTO "HistoricoReserva" (
  "id",
  "reservaId",
  "estadoAnterior",
  "estadoNovo",
  "ator",
  "motivo",
  "correlacaoId"
)
SELECT
  'legado:' || "id",
  "id",
  NULL,
  "estado",
  'SISTEMA'::"AtorTransicaoReserva",
  'Estado existente antes da trilha de auditoria.',
  'migracao:controle-operacional'
FROM "Reserva"
ON CONFLICT ("id") DO NOTHING;
```

Na fotografia atual, o resultado esperado é uma reserva antiga e um histórico inicial. Se a contagem mudar antes da manutenção, a regra continua sendo: nenhuma reserva pode ficar sem histórico inicial.

Verificação:

```sql
SELECT COUNT(*) AS reservas_sem_historico
FROM "Reserva" r
WHERE NOT EXISTS (
  SELECT 1
  FROM "HistoricoReserva" h
  WHERE h."reservaId" = r."id"
);
```

O resultado obrigatório é `0`.

### 7.7 Backfill obrigatório de notificações

Antes de remover `identificadorExterno`, `enviadaEm` ou `erro` de `NotificacaoReserva`:

1. criar `EntregaNotificacao`;
2. copiar cada notificação antiga para o canal `EMAIL`;
3. copiar cada notificação antiga para o canal `WHATSAPP` somente conforme a política estabelecida pela migração original;
4. transformar os estados antigos em `PENDENTE`, `ENVIADA`, `FALHOU` ou `CANCELADA`;
5. preservar o identificador externo e a data de envio;
6. comparar contagens;
7. só depois remover as colunas antigas.

Na fotografia atual existem zero notificações, mas o script não pode depender disso. O banco pode receber dados antes da janela de manutenção.

Verificações mínimas:

```sql
SELECT COUNT(*) FROM "NotificacaoReserva";
SELECT "canal", COUNT(*) FROM "EntregaNotificacao" GROUP BY "canal";

SELECT COUNT(*) AS notificacoes_sem_entrega
FROM "NotificacaoReserva" n
WHERE NOT EXISTS (
  SELECT 1
  FROM "EntregaNotificacao" e
  WHERE e."notificacaoReservaId" = n."id"
);
```

O último resultado obrigatório é `0` para toda notificação que, segundo a regra do produto, deve possuir entrega.

### 7.8 Preservação e remoção das tabelas antigas

Para cada tabela antiga:

| Tabela | Ação antes de remover | Condição de remoção |
|---|---|---|
| `MensagemProcessadaWhatsApp` | Exportar para armazenamento privado, registrar contagem e checksum. | Branch restaurável criada e exportação conferida. |
| `EnvioPublico` | Confirmar que seus dados já foram substituídos por `ContadorLimitePublico` ou que não precisam ser migrados. | Consulta e regra de conversão registradas. |
| `LimiteTentativasPublico` | Verificar se não há registros úteis e se o novo contador está ativo. | Contagem e comparação concluídas. |
| `IntegracaoGoogleAgenda` | Confirmar contagem zero e escopo fora do MVP. | Contagem zero e produto de acordo. |

Depois da remoção, a cópia do Neon é o rollback durante sete dias. Não manter tabelas “fantasma” no schema `public`, pois isso perpetua o drift.

### 7.9 Proteção contra reserva dupla

O script de reconciliação precisa executar a mesma proteção da migração `20260821200000_proteger_concorrencia_reservas`:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Reserva"
ADD CONSTRAINT "Reserva_sem_sobreposicao_ativa"
EXCLUDE USING GIST (
  "perfilProfissionalId" WITH =,
  tstzrange("inicio", "fim", '[)') WITH &&
)
WHERE (
  "estado" IN (
    'AGUARDANDO_PAGAMENTO',
    'AGUARDANDO_CONFIRMACAO',
    'CONFIRMADA',
    'ALTERACAO_SOLICITADA'
  )
);
```

Antes disso, executar a consulta de sobreposição da própria migração. Se aparecer qualquer par conflitante, parar a implantação e resolver o caso de negócio manualmente. Nunca apagar uma das reservas automaticamente.

### 7.10 Histórico imutável

Criar também a função e o gatilho da migração original:

```sql
CREATE FUNCTION "impedir_mutacao_historico_reserva"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'O histórico de reserva é imutável.';
END;
$$;

CREATE TRIGGER "HistoricoReserva_imutavel"
BEFORE UPDATE OR DELETE ON "HistoricoReserva"
FOR EACH ROW EXECUTE FUNCTION "impedir_mutacao_historico_reserva"();
```

O ensaio precisa provar que inserir um novo histórico é permitido e que atualizar ou apagar um histórico existente é rejeitado.

### 7.11 Ensaio completo na branch do Neon

Executar o script com parada no primeiro erro:

```bash
psql "$DIRECT_URL" -v ON_ERROR_STOP=1 \
  -f scripts/banco/reconciliar-neon-20260827.sql
```

Depois:

```bash
npx prisma migrate diff \
  --from-config-datasource \
  --to-schema prisma/schema.prisma \
  --exit-code
```

O resultado precisa ser código `0`. Em seguida, validar separadamente `btree_gist`, a constraint e o gatilho, pois esses objetos podem não aparecer na comparação do Prisma.

### 7.12 Alinhar o histórico do Prisma

Somente depois de comprovar que todos os efeitos das cinco migrações existem, marcar cada uma como aplicada, na ordem:

```bash
npx prisma migrate resolve --applied 20260821194000_alinhar_schema_base
npx prisma migrate resolve --applied 20260821195000_controle_operacional_backend
npx prisma migrate resolve --applied 20260821200000_proteger_concorrencia_reservas
npx prisma migrate resolve --applied 20260821201000_recuperar_notificacao_denuncia
npx prisma migrate resolve --applied 20260821202000_saida_whatsapp_confiavel
```

Regras para essa etapa:

- executar primeiro na branch de ensaio;
- verificar a equivalência de cada migração antes de marcar;
- não rodar os cinco comandos “no automático” se uma verificação falhar;
- nunca inserir linhas manualmente em `_prisma_migrations`;
- repetir `npx prisma migrate status` no fim e exigir “Database schema is up to date”.

### 7.13 Teste em PostgreSQL descartável

Com Node 24 e Docker disponíveis:

```bash
npm run test:integracao
```

Esse comando já cobre:

- banco vazio recebendo todas as migrações;
- banco antigo recebendo a atualização;
- comparação final com o schema;
- backup e restauração;
- suíte de integração em PostgreSQL real.

Não substituir esse gate por testes unitários. SQLite, mocks e validação de TypeScript não reproduzem a constraint GiST nem o comportamento concorrente do PostgreSQL.

### 7.14 Aplicação no banco principal

Somente quando a branch de ensaio passar por completo:

1. confirmar novamente a janela de manutenção;
2. criar uma nova branch de backup imediatamente antes da alteração;
3. repetir as consultas de contagem e sobreposição;
4. comparar o checksum do script com o script ensaiado;
5. aplicar exatamente o mesmo arquivo SQL;
6. validar todos os objetos e backfills;
7. marcar as migrações como aplicadas;
8. executar `migrate status` e `migrate diff`;
9. implantar o código compatível;
10. executar os smoke tests de reserva, transição e lembrete;
11. reabrir reservas e webhooks gradualmente;
12. observar erros e métricas por pelo menos 30 minutos.

### 7.15 Rollback do banco

Se o script falhar antes do `COMMIT`, a transação precisa desfazer as alterações. Investigar a causa na branch de ensaio e não insistir no banco principal.

Se a falha aparecer depois do `COMMIT`:

1. manter reservas, cron e webhooks pausados;
2. não tentar “desfazer” tabelas manualmente;
3. promover/restaurar a branch de backup do Neon;
4. apontar a aplicação para a cópia restaurada;
5. validar as contagens e uma leitura básica;
6. somente depois reabrir o tráfego.

`prisma migrate resolve --rolled-back` não restaura dados. Ele só altera o estado registrado de uma migração. Portanto, não deve ser usado como substituto da restauração do banco.

---

## 8. BUG-01 — Criar e ativar `HistoricoReserva`

### Situação

**Confirmado e crítico.** O modelo existe no Prisma e é usado na criação e nas transições de reserva, mas a tabela não existe no Neon.

### Resultado esperado

- toda reserva possui pelo menos um evento de histórico;
- cada mudança de estado cria um novo evento;
- os eventos antigos não podem ser alterados nem apagados;
- repetir uma operação com a mesma correlação não duplica o evento;
- nenhuma ação falha com `P2021` por falta de `HistoricoReserva`.

### Arquivos envolvidos

- [`prisma/schema.prisma`](../prisma/schema.prisma)
- [`prisma/migrations/20260821195000_controle_operacional_backend/migration.sql`](../prisma/migrations/20260821195000_controle_operacional_backend/migration.sql)
- [`prisma/migrations/20260821200000_proteger_concorrencia_reservas/migration.sql`](../prisma/migrations/20260821200000_proteger_concorrencia_reservas/migration.sql)
- [`prisma/migrations/20260821201000_recuperar_notificacao_denuncia/migration.sql`](../prisma/migrations/20260821201000_recuperar_notificacao_denuncia/migration.sql)
- [`src/modulos/agenda/ciclo-reserva.ts`](../src/modulos/agenda/ciclo-reserva.ts)
- [`src/modulos/agenda/consultas.ts`](../src/modulos/agenda/consultas.ts)
- novo script de reconciliação descrito na seção 7.

### Passos de correção

1. Executar todo o runbook da seção 7 em uma branch do Neon.
2. Criar o enum `AtorTransicaoReserva` se ele ainda não existir.
3. Criar `HistoricoReserva` com chave primária, campos, índice e chave estrangeira descritos na migração.
4. Executar o backfill de todas as reservas existentes.
5. Criar o índice único `(reservaId, correlacaoId)`.
6. Criar a função e o gatilho de imutabilidade.
7. Regenerar o Prisma Client somente se o schema ou a geração estiverem desatualizados:

   ```bash
   npx prisma generate
   ```

8. Executar o fluxo completo de criação e de mudança de estado de uma reserva.
9. Confirmar que o histórico é incluído nas consultas sem erro.

### Teste que deve existir

Adicionar ou completar um teste de integração que:

1. cria um perfil e uma reserva;
2. confere um evento inicial com `estadoAnterior = null`;
3. confirma a reserva;
4. confere um segundo evento com os estados anterior e novo corretos;
5. repete a mesma correlação e garante que não há duplicação;
6. tenta alterar e apagar um evento por SQL e recebe erro do gatilho.

### Critérios de aceite

- [ ] `to_regclass('public."HistoricoReserva"')` não retorna `NULL`.
- [ ] Não existem reservas sem histórico.
- [ ] O índice `HistoricoReserva_reservaId_correlacaoId_key` existe.
- [ ] O gatilho `HistoricoReserva_imutavel` existe e bloqueia `UPDATE` e `DELETE`.
- [ ] Criar, confirmar, recusar, cancelar, remarcar e concluir uma reserva não gera `P2021`.
- [ ] A suíte de integração passa em PostgreSQL real.
- [ ] `prisma migrate diff --exit-code` retorna 0.

### Rollback

Restaurar a branch de backup do Neon conforme a seção 7.15. Não remover somente a tabela nova se o código implantado já depender dela.

---

## 9. BUG-02 — Criar e ativar `EntregaNotificacao`

### Situação

**Confirmado e crítico.** O cron e o ciclo da reserva usam o modelo, mas a tabela não existe no Neon.

### Resultado esperado

- cada lembrete possui entregas independentes por canal;
- uma falha no WhatsApp não apaga o estado do e-mail, e vice-versa;
- tentativas, bloqueio temporário, identificador externo e erro ficam registrados;
- o cron não responde 503 por falta da tabela;
- repetir o processamento não cria entregas duplicadas.

### Arquivos envolvidos

- [`prisma/schema.prisma`](../prisma/schema.prisma)
- [`prisma/migrations/20260821195000_controle_operacional_backend/migration.sql`](../prisma/migrations/20260821195000_controle_operacional_backend/migration.sql)
- [`src/modulos/notificacoes/processar-lembretes.ts`](../src/modulos/notificacoes/processar-lembretes.ts)
- [`src/app/api/cron/lembretes/route.ts`](../src/app/api/cron/lembretes/route.ts)
- [`testes/unitarios/notificacoes-entregas.test.ts`](../testes/unitarios/notificacoes-entregas.test.ts)
- novo script de reconciliação descrito na seção 7.

### Passos de correção

1. Executar o runbook da seção 7.
2. Criar os enums `CanalNotificacao` e `EstadoEntregaNotificacao` se estiverem ausentes.
3. Criar `EntregaNotificacao` com os limites de tentativas, índices e chave estrangeira.
4. Criar `chaveIdempotencia` nas notificações antigas e preencher antes de tornar o campo obrigatório.
5. Fazer o backfill por canal antes de apagar os campos agregados antigos.
6. Conferir contagens e amostras na branch de ensaio.
7. Executar o cron com fornecedores simulados somente em desenvolvimento.
8. Executar um envio real em homologação depois de configurar Resend e Evolution.

### Casos de teste obrigatórios

- notificação nova cria exatamente uma entrega de e-mail e uma de WhatsApp quando os dois canais se aplicam;
- repetir a criação não duplica `(notificacaoReservaId, canal)`;
- uma entrega vencida é adquirida por apenas um trabalhador;
- falha temporária incrementa tentativas e agenda nova tentativa;
- sucesso grava `identificadorExterno` e `enviadaEm`;
- entrega que ultrapassa o limite termina em `FALHOU`;
- reserva cancelada cancela entregas pendentes;
- token incorreto do cron retorna 401/403 conforme o contrato, sem executar trabalho;
- indisponibilidade do banco retorna falha controlada, sem fingir sucesso.

### Critérios de aceite

- [ ] `to_regclass('public."EntregaNotificacao"')` não retorna `NULL`.
- [ ] Não existem notificações que deveriam ter entrega e ficaram sem entrega.
- [ ] A unicidade por notificação e canal está ativa.
- [ ] O índice de busca por estado, próxima tentativa e bloqueio existe.
- [ ] O cron autorizado termina sem `P2021`.
- [ ] Repetir o cron não duplica envio.
- [ ] Os testes unitários e de integração de notificações passam.

### Rollback

Pausar o cron e restaurar a branch de backup. Não voltar a usar os campos antigos depois que o código novo estiver implantado.

---

## 10. BUG-03 — Manter `retry` nos `error.tsx` e provar seu funcionamento

### Situação

**Falso positivo na versão atual.** O projeto usa Next.js 16.3.0. A documentação incluída nessa versão define `retry()` como a opção normal para buscar e renderizar novamente o conteúdo de um Error Boundary. `reset()` também existe, mas apenas limpa o estado e renderiza de novo sem refazer a busca; ele não é a substituição correta para erros de Server Components.

Portanto, trocar `retry` por `reset` implementaria uma conclusão antiga e poderia piorar a recuperação.

### Arquivos envolvidos

- [`src/app/p/[slug]/error.tsx`](../src/app/p/%5Bslug%5D/error.tsx)
- [`src/app/profissionais/error.tsx`](../src/app/profissionais/error.tsx)
- [`src/app/reserva/[token]/error.tsx`](../src/app/reserva/%5Btoken%5D/error.tsx)
- [`src/componentes/erro-rota-publica.tsx`](../src/componentes/erro-rota-publica.tsx)
- novo teste unitário do componente de erro.

### Correção correta

Não alterar a propriedade para `reset`. Fazer somente o seguinte:

1. manter a assinatura `retry: () => void` nos três arquivos;
2. manter `onClick={retry}` no componente compartilhado;
3. criar um teste que renderiza `ErroRotaPublica` com uma função simulada;
4. clicar em “Tentar novamente”;
5. conferir que a função foi chamada uma vez;
6. opcionalmente criar uma rota controlada somente para E2E que falha na primeira leitura e funciona depois do retry; não deixar essa rota habilitada em produção.

### Critérios de aceite

- [ ] O botão chama a função `retry` recebida.
- [ ] O TypeScript aceita a assinatura nos três `error.tsx`.
- [ ] Uma falha temporária controlada é recuperada sem recarregar toda a página.
- [ ] Nenhum arquivo foi trocado para `reset` sem um caso específico e documentado.
- [ ] A conclusão corrigida foi registrada no catálogo ou na issue correspondente.

### Rollback

Como a mudança esperada é apenas adicionar teste, o rollback consiste em reverter somente o teste se ele estiver incorreto. O código de `retry` deve permanecer.

---

## 11. BUG-04 — Impedir reservas simultâneas para o mesmo intervalo

### Situação

**Confirmado no banco, parcialmente corrigido no código.** O ciclo atual já usa transação `Serializable`, há tradução dos conflitos de concorrência para o código de domínio `CONFLITO` e existe uma migração com constraint de exclusão. O Neon ainda não recebeu a constraint, então a última barreira de segurança não está ativa.

### Por que são necessárias duas barreiras

1. A transação `Serializable` reduz a chance de duas transações incompatíveis terminarem juntas.
2. A constraint no PostgreSQL é a garantia final: mesmo que outra rota ou um código futuro esqueça a validação, o banco recusa a sobreposição.

Uma verificação `SELECT` seguida de `INSERT` não é suficiente sozinha porque dois clientes podem ler “livre” antes que qualquer um grave.

### Arquivos envolvidos

- [`src/modulos/agenda/ciclo-reserva.ts`](../src/modulos/agenda/ciclo-reserva.ts)
- [`src/modulos/agenda/consultas.ts`](../src/modulos/agenda/consultas.ts)
- [`src/compartilhado/validacao-action.ts`](../src/compartilhado/validacao-action.ts)
- [`prisma/migrations/20260821200000_proteger_concorrencia_reservas/migration.sql`](../prisma/migrations/20260821200000_proteger_concorrencia_reservas/migration.sql)
- [`testes/integracao/concorrencia-backend.test.ts`](../testes/integracao/concorrencia-backend.test.ts)

### Passos de correção

1. Executar a consulta de sobreposição antes da constraint.
2. Se houver conflito, pausar e pedir ao profissional para decidir qual reserva é válida.
3. Executar o runbook de banco da seção 7.
4. Confirmar `btree_gist` e `Reserva_sem_sobreposicao_ativa`.
5. Manter `isolationLevel: "Serializable"` na criação e nas transições que trocam horário.
6. Manter o mapeamento de SQLSTATE `23P01`, erros Prisma equivalentes e `P2034` para `CONFLITO`.
7. Não devolver detalhes internos do PostgreSQL ao cliente.
8. Rodar o teste concorrente em PostgreSQL real.

### Teste concorrente obrigatório

O teste precisa:

1. criar um perfil, serviço e horário disponível;
2. disparar duas solicitações de reserva ao mesmo tempo para o mesmo intervalo;
3. aguardar ambas com `Promise.allSettled`;
4. exigir exatamente um sucesso;
5. exigir exatamente um erro de domínio `CONFLITO`;
6. consultar o banco e encontrar somente uma reserva ativa naquele intervalo;
7. repetir o cenário várias vezes para reduzir falso positivo;
8. provar que horários adjacentes, como `[14:00, 15:00)` e `[15:00, 16:00)`, continuam permitidos.

Também testar remarcação concorrente e expiração de `AGUARDANDO_PAGAMENTO`.

### Critérios de aceite

- [ ] A constraint existe no Neon de homologação e produção.
- [ ] O teste paralelo sempre resulta em um sucesso e um conflito.
- [ ] Não há duas reservas ativas sobrepostas para o mesmo profissional.
- [ ] Horários adjacentes continuam válidos.
- [ ] O cliente recebe mensagem amigável de horário indisponível.
- [ ] O log registra correlação, mas não vaza SQL nem dados pessoais.

### Rollback

Se a constraint rejeitar dados válidos por uma regra errada, manter novas reservas pausadas, restaurar o banco e corrigir a regra na branch de ensaio. Não retirar a constraint em produção e continuar operando sem uma barreira equivalente.

---

## 12. BUG-05 — Localizar e eliminar o warning do `pg`

### Situação

**Causa do catálogo não confirmada.** `new PrismaPg({ connectionString })` é um modo suportado e cria um pool do `pg` internamente. Trocar isso por um pool externo sem evidência acrescentaria configuração, mas não necessariamente corrigiria o warning.

O ponto mais suspeito no código atual é o `Promise.all` em `validarIntervaloDisponivel`, porque essa função é chamada com um `Prisma.TransactionClient`. Uma transação interativa usa uma única conexão; tentar colocar duas consultas dessa mesma transação em paralelo pode acionar o warning do driver.

### Arquivos envolvidos

- [`src/compartilhado/prisma.ts`](../src/compartilhado/prisma.ts)
- [`src/modulos/agenda/consultas.ts`](../src/modulos/agenda/consultas.ts)
- [`src/modulos/agenda/ciclo-reserva.ts`](../src/modulos/agenda/ciclo-reserva.ts)
- testes de integração da agenda.

### Etapa 1 — obter a prova da origem

Rodar em Node 24, no cenário que cria ou remarca uma reserva:

```bash
NODE_OPTIONS=--trace-deprecation npm run test:integracao
```

Se o teste completo for grande, executar diretamente o arquivo de integração correspondente, mantendo PostgreSQL real. O resultado precisa mostrar a pilha completa do warning.

Não alterar `src/compartilhado/prisma.ts` antes de obter essa pilha.

### Etapa 2 — correção esperada se a pilha confirmar `consultas.ts`

Substituir apenas as duas consultas dentro da transação:

```ts
const bloqueio = await banco.bloqueioAgenda.findFirst({ /* ... */ });
const reserva = await banco.reserva.findFirst({ /* ... */ });
```

No lugar de:

```ts
const [bloqueio, reserva] = await Promise.all([ /* ... */ ]);
```

Isso não significa retirar todos os `Promise.all` do projeto. Consultas independentes usando o cliente global e o pool podem continuar paralelas. A serialização é necessária apenas quando as operações compartilham a mesma conexão de uma transação interativa.

### Etapa 3 — só configurar pool se houver medição

Manter o singleton do Prisma. Somente criar um `Pool` explícito se houver necessidade real de definir `max`, tempo de conexão ou encerramento, baseada no limite de conexões do Neon e no número de instâncias do deploy.

Antes de escolher `max`, registrar:

- limite de conexões do plano Neon;
- número máximo de instâncias simultâneas da aplicação;
- conexões reservadas para migração e administração;
- fórmula usada para dividir o limite.

Sem essa medição, manter os padrões do adaptador.

### Testes obrigatórios

- rodar o caso antes da mudança e capturar o warning;
- rodar o mesmo caso depois e não encontrar o warning;
- executar:

  ```bash
  NODE_OPTIONS=--throw-deprecation npm run test:integracao
  ```

- provar que as consultas ainda detectam bloqueios e reservas conflitantes;
- executar teste de concorrência de BUG-04.

### Critérios de aceite

- [ ] A pilha do warning foi registrada na issue/commit.
- [ ] A causa apontada pela pilha foi corrigida, sem mudanças especulativas.
- [ ] `--throw-deprecation` não derruba a suíte de integração.
- [ ] O singleton do Prisma continua único por processo.
- [ ] Não houve aumento não medido do número de conexões.

### Rollback

Reverter somente a serialização das consultas se ela causar regressão comprovada. Se um pool explícito tiver sido introduzido, voltar ao adaptador com `connectionString` e investigar a medição antes de tentar outra configuração.

---

## 13. BUG-06 — CSP compatível com Clerk e demais integrações

### Situação

**Confirmado.** `next.config.ts` envia uma CSP manual em modo relatório com `script-src 'self'`. O Clerk carrega recursos próprios e usa worker; por isso aparecem violações. Promover a política atual para bloqueante quebraria autenticação.

### Decisão de arquitetura

Ter uma única fonte para a CSP: `clerkMiddleware` em `src/proxy.ts`. Remover somente o cabeçalho CSP de `next.config.ts`, mantendo os demais cabeçalhos de segurança.

Dois cabeçalhos CSP criados por lugares diferentes são aplicados juntos pelo navegador. Uma política permissiva não “anula” a outra; a interseção pode bloquear recursos legítimos. Por isso não se deve manter a CSP antiga junto da nova.

### Arquivos envolvidos

- [`src/proxy.ts`](../src/proxy.ts)
- [`next.config.ts`](../next.config.ts)
- [`src/app/layout.tsx`](../src/app/layout.tsx)
- [`package.json`](../package.json)
- [`package-lock.json`](../package-lock.json)
- testes E2E de autenticação e cabeçalhos.

### Passos de correção

1. Atualizar `@clerk/nextjs` para uma versão compatível igual ou superior a 7.7.8, sem pular para uma major automaticamente.
2. Ler a nota de versão e executar instalação normal para atualizar o lockfile.
3. Remover `politicaCspRelatorio` e somente a entrada `Content-Security-Policy-Report-Only` de `next.config.ts`.
4. Manter `Referrer-Policy`, HSTS, `X-Content-Type-Options`, `X-Frame-Options` e `Permissions-Policy`.
5. Configurar no `clerkMiddleware`:

   ```ts
   export default clerkMiddleware({
     contentSecurityPolicy: {
       strict: true,
       reportOnly: true,
       directives: {
         "default-src": ["'self'"],
         "base-uri": ["'self'"],
         "form-action": ["'self'"],
         "frame-ancestors": ["'none'"],
         "object-src": ["'none'"],
         "style-src": ["'self'", "'unsafe-inline'"],
         "img-src": ["'self'", "blob:", "data:", "https:"],
         "font-src": ["'self'", "data:"],
         "connect-src": [
           "'self'",
           "https://api.stripe.com",
           "https://challenges.cloudflare.com",
           "https://*.sentry.io",
         ],
         "frame-src": [
           "'self'",
           "https://js.stripe.com",
           "https://challenges.cloudflare.com",
         ],
       },
     },
   });
   ```

   As diretivas do projeto são mescladas às diretivas necessárias ao Clerk. Conferir o cabeçalho final; não presumir que a configuração gerada está correta.

6. Adicionar `dynamic` ao `ClerkProvider` em `src/app/layout.tsx` para permitir a CSP estrita com nonce:

   ```tsx
   <ClerkProvider dynamic /* demais propriedades atuais */>
   ```

7. Medir o impacto da renderização dinâmica no build e nas páginas públicas.
8. Permanecer inicialmente com `reportOnly: true`.
9. Validar login, cadastro, logout, Turnstile, Stripe, Sentry e todas as imagens/fontes.
10. Somente após não haver violação legítima, alterar para `reportOnly: false`.

### Testes automatizados obrigatórios

- cada resposta possui exatamente um cabeçalho CSP, não dois;
- em modo estrito, cada resposta recebe nonce e requisições diferentes recebem nonces diferentes;
- a página de login carrega e aceita interação;
- a página de cadastro carrega e aceita interação;
- logout e troca de sessão funcionam;
- o console não contém violação CSP legítima;
- Stripe e Turnstile não são bloqueados;
- uma tentativa de script inline sem nonce é bloqueada quando a política estiver ativa;
- os demais cabeçalhos de segurança continuam presentes.

### Roteiro manual no navegador

1. abrir DevTools na aba Console e Rede;
2. acessar página inicial, diretório, perfil público e reserva pública;
3. entrar, abrir todas as páginas do painel e sair;
4. abrir checkout/portal Stripe em ambiente de teste;
5. executar o Turnstile em ambiente configurado;
6. filtrar o console por `Content Security Policy`;
7. registrar cada origem bloqueada e provar por que ela é necessária antes de permiti-la.

Nunca adicionar `*`, `'unsafe-eval'` ou um domínio inteiro apenas para silenciar o console.

### Critérios de aceite

- [ ] Existe uma única CSP por resposta.
- [ ] O Clerk funciona com a política estrita.
- [ ] Não há violações legítimas nas rotas públicas e privadas.
- [ ] Scripts sem nonce são recusados em modo ativo.
- [ ] A política passou primeiro pelo modo relatório.
- [ ] O impacto de `ClerkProvider dynamic` foi medido.
- [ ] A suíte E2E autenticada usa uma conta Clerk de teste e banco isolado.

### Rollback

Voltar temporariamente para `reportOnly: true`, mantendo a geração da CSP pelo Clerk. Não restaurar a política manual incompatível. Se a atualização do Clerk causar outra regressão, reverter pacote e lockfile juntos.

---

## 14. BUG-07 — Completar e validar a configuração da Evolution API

### Situação

**Configuração local incompleta.** O código exige as chaves corretas e `.env.example` já as documenta. O `.env` local consultado contém algumas chaves antigas e não possui `EVOLUTION_API_HOST_PERMITIDO` nem `EVOLUTION_WEBHOOK_PUBLIC_URL`.

### Arquivos envolvidos

- `.env` local, nunca versionado;
- [`.env.example`](../.env.example), somente se a documentação precisar ser ajustada;
- [`src/modulos/integracoes/whatsapp/configuracao.ts`](../src/modulos/integracoes/whatsapp/configuracao.ts)
- [`src/modulos/integracoes/whatsapp/cliente-evolution.ts`](../src/modulos/integracoes/whatsapp/cliente-evolution.ts)
- [`src/app/api/webhooks/whatsapp/route.ts`](../src/app/api/webhooks/whatsapp/route.ts)
- [`Planejamento/Guia-Passo-a-Passo-Evolution-API-WhatsApp.md`](Guia-Passo-a-Passo-Evolution-API-WhatsApp.md)

### Valores que cada ambiente precisa ter

```dotenv
WHATSAPP_BOT_ENABLED=false
WHATSAPP_SIMULATION_ENABLED=false
WHATSAPP_MAX_INSTANCES=1
EVOLUTION_API_URL=https://evolution.seu-dominio.com
EVOLUTION_API_HOST_PERMITIDO=evolution.seu-dominio.com
EVOLUTION_API_KEY=<segredo-com-pelo-menos-16-caracteres>
EVOLUTION_WEBHOOK_PUBLIC_URL=https://app.seu-dominio.com/api/webhooks/whatsapp
```

Regras:

- `EVOLUTION_API_URL` e `EVOLUTION_WEBHOOK_PUBLIC_URL` precisam usar HTTPS fora da simulação;
- `EVOLUTION_API_HOST_PERMITIDO` contém somente o hostname, sem `https://`, caminho ou barra final;
- o hostname precisa ser exatamente igual ao hostname de `EVOLUTION_API_URL`;
- a API key deve ficar no gerenciador de segredos do ambiente;
- `WHATSAPP_SIMULATION_ENABLED=true` só é aceito em desenvolvimento;
- `WHATSAPP_BOT_ENABLED` continua `false` até todos os testes reais passarem.

Remover do `.env` local as chaves antigas sem uso, depois de confirmar com `rg`, como `EVOLUTION_INSTANCE_NAME` e variáveis da Meta. Não imprimir seus valores no terminal.

### Sequência de ativação

1. concluir BUG-01, BUG-02 e BUG-04;
2. configurar as variáveis na máquina e no ambiente de homologação;
3. executar testes unitários de configuração, URL HTTPS, host divergente e simulação;
4. confirmar conectividade TLS entre aplicação e Evolution;
5. criar uma instância de teste para um profissional de teste;
6. obter e escanear o QR code;
7. verificar que `numeroConectado` é persistido corretamente;
8. enviar um evento real `messages.upsert`;
9. confirmar autenticação do webhook por segredo individual da integração;
10. repetir o mesmo evento e provar idempotência;
11. testar desconexão e reconexão;
12. testar saída de mensagem e falha temporária;
13. testar limite de instâncias;
14. validar os avisos sobre risco de número pessoal;
15. só então mudar `WHATSAPP_BOT_ENABLED=true` em homologação;
16. repetir o roteiro antes da ativação em produção.

### Testes de segurança obrigatórios

- corpo maior que 256 KiB retorna 413;
- conteúdo que não é JSON retorna 400;
- JSON inválido retorna 400;
- evento fora do contrato retorna 422/400;
- ausência de autorização retorna 401;
- segredo inválido retorna 403;
- instância inexistente não revela se outro perfil existe;
- repetição da mesma mensagem não repete a ação de negócio;
- URL da Evolution não pode apontar para host diferente do permitido;
- segredos nunca aparecem nos logs.

### Critérios de aceite

- [ ] Todas as variáveis existem nos ambientes corretos.
- [ ] Nenhum segredo foi commitado.
- [ ] Simulação continua impossível em produção.
- [ ] QR, conexão, mensagem recebida, resposta, desconexão e reconexão foram testados na Evolution real.
- [ ] O bot só foi habilitado depois dos testes.
- [ ] Há procedimento de desligamento conhecido pela equipe.

### Rollback

Definir `WHATSAPP_BOT_ENABLED=false`, desabilitar os webhooks na Evolution e manter as reservas no banco. Não apagar histórico ou entregas pendentes durante o rollback.

---

## 15. BUG-08 — Padronizar o ambiente em Node 24

### Situação

**Não é bug do script.** O projeto declara Node 24.x em `package.json`, `.nvmrc`, tipos do Node e testes. A falha observada ocorreu porque a máquina executava Node 26.7.0.

Node 24 é uma versão LTS; Node 26 ainda está no canal Current na data desta conferência. A trava evita que uma versão não homologada produza resultados diferentes.

### Arquivos envolvidos

- [`.nvmrc`](../.nvmrc)
- [`package.json`](../package.json)
- [`scripts/testar-integracao.mjs`](../scripts/testar-integracao.mjs)
- configuração da CI;
- configuração de runtime da Vercel.

### Passos de resolução

1. executar `nvm install 24` e `nvm use` localmente;
2. confirmar `v24.x`;
3. configurar a CI para ler `.nvmrc` ou declarar `node-version: 24`;
4. configurar o projeto na Vercel para Node 24;
5. manter `engines.node = 24.x`;
6. manter `@types/node` na família 24;
7. opcionalmente melhorar a mensagem do script para exibir a versão encontrada, sem retirar a trava.

### O que não fazer

- não aceitar automaticamente qualquer versão `>=24`;
- não remover a validação para conseguir rodar com Node 26;
- não atualizar somente `.nvmrc` e esquecer CI, Vercel, tipos e lockfile.

### Processo futuro para migrar de versão

Quando Node 26 for LTS e houver decisão de atualização:

1. criar uma branch específica;
2. atualizar `.nvmrc`, `engines`, `@types/node` e CI juntos;
3. reinstalar dependências;
4. executar lint, typecheck, unitários, integração, E2E e build;
5. revisar warnings de dependências;
6. implantar primeiro em preview;
7. só então mudar produção.

### Critérios de aceite

- [ ] Local, CI e Vercel usam Node 24.x.
- [ ] `npm run test:integracao` não para por versão incorreta.
- [ ] A trava do script continua existindo.
- [ ] O README informa `nvm use` antes dos comandos do projeto.

### Rollback

Se uma alteração de configuração falhar, voltar todos os ambientes à versão 24 declarada no repositório. Não misturar artefatos instalados por Node 26 com a validação em Node 24; reinstalar dependências se necessário.

---

## 16. BUG-09 — Retornar HTTP 404 real nas páginas públicas inexistentes

### Situação

**Confirmado.** As páginas renderizam `ErroConteudo` para qualquer falha, inclusive `NAO_ENCONTRADO`, e por isso respondem 200.

Há uma sutileza do Next.js: as duas rotas têm `loading.tsx`. Quando o carregamento começa a ser enviado ao navegador antes da verificação, um `notFound()` posterior pode acrescentar `noindex`, mas o status já enviado permanece 200. Para obter 404 real, a existência do recurso precisa ser verificada antes do streaming da rota.

### Arquivos envolvidos

- [`src/app/p/[slug]/page.tsx`](../src/app/p/%5Bslug%5D/page.tsx)
- [`src/app/p/[slug]/loading.tsx`](../src/app/p/%5Bslug%5D/loading.tsx)
- novo `src/app/p/[slug]/not-found.tsx`;
- [`src/app/reserva/[token]/page.tsx`](../src/app/reserva/%5Btoken%5D/page.tsx)
- [`src/app/reserva/[token]/loading.tsx`](../src/app/reserva/%5Btoken%5D/loading.tsx)
- novo `src/app/reserva/[token]/not-found.tsx`;
- possível componente público compartilhado de “não encontrado”;
- testes E2E públicos.

### Regra de classificação do erro

- `NAO_ENCONTRADO` → chamar `notFound()`.
- `INTEGRACAO_INDISPONIVEL`, `ERRO_INTERNO` ou falha temporária → mostrar erro recuperável ou lançar para `error.tsx`.
- dados inválidos no parâmetro → retornar 404 somente se esse for o contrato público definido; não mascarar falha interna como 404.

### Passos de correção para `/p/[slug]`

1. remover ou reposicionar o `loading.tsx` do segmento para não iniciar streaming antes da consulta de existência;
2. buscar primeiro somente o perfil público;
3. se `perfil.sucesso === false` e `perfil.erro.codigo === "NAO_ENCONTRADO"`, chamar `notFound()`;
4. se for outro erro, manter o tratamento de falha real;
5. somente depois da existência confirmada, carregar serviços e avaliações, em paralelo se forem consultas independentes;
6. criar `not-found.tsx` com cabeçalho público, título claro, texto humano e link para o diretório;
7. ajustar `generateMetadata` para não anunciar um slug inexistente como título válido, se a consulta de metadata for mantida.

Estrutura esperada:

```ts
const perfil = await obterPerfilPublicoAction({ slug });

if (!perfil.sucesso) {
  if (perfil.erro.codigo === "NAO_ENCONTRADO") notFound();
  return <ErroPublicoRecuperavel erro={perfil.erro} />;
}

const [servicos, avaliacoes] = await Promise.all([/* ... */]);
```

### Passos de correção para `/reserva/[token]`

1. impedir o streaming antes de saber se o token existe;
2. consultar a reserva;
3. chamar `notFound()` somente para `NAO_ENCONTRADO`;
4. criar `not-found.tsx` sem revelar se o token existiu anteriormente;
5. manter falhas temporárias fora do 404.

### Testes obrigatórios

Usar uma requisição HTTP real, não apenas verificar texto no React:

- slug inexistente → status 404, página correta e meta `noindex`;
- token inexistente → status 404, página correta e meta `noindex`;
- slug existente → status 200 e conteúdo normal;
- token existente → status 200 e reserva normal;
- falha temporária simulada → não vira 404;
- a resposta não começa a ser transmitida antes da decisão de existência.

Exemplo de asserção Playwright:

```ts
const resposta = await page.goto("/p/slug-que-nao-existe");
expect(resposta?.status()).toBe(404);
```

### Critérios de aceite

- [ ] Os dois recursos inexistentes retornam HTTP 404 real.
- [ ] Os recursos existentes continuam em HTTP 200.
- [ ] Falhas internas não são escondidas como 404.
- [ ] A página 404 é acessível e oferece um próximo caminho útil.
- [ ] O teste verifica status, corpo e `noindex`.

### Rollback

Reverter a mudança da rota e restaurar o loading anterior somente se houver regressão grave. O rollback reabre o soft 404 e, por isso, deve ser temporário e acompanhado de uma nova correção.

---

## 17. BUG-10 — Dar acesso às integrações no celular sem lotar a barra inferior

### Situação

**Falha de descoberta confirmada.** A rota `/painel/integracoes` aparece no menu lateral de desktop, mas não há caminho visível no celular. Entretanto, a barra inferior foi desenhada com cinco destinos principais: Início, Agenda, Serviços, Perfil e Plano. Adicionar um sexto item estreitaria os alvos de toque e quebraria essa decisão de navegação.

### Solução escolhida

Manter os cinco destinos da barra inferior e adicionar um botão claro “Integrações opcionais” no cabeçalho de `/painel/perfil`.

Fluxo móvel final:

```text
Barra inferior → Perfil → Integrações opcionais → /painel/integracoes
```

### Arquivos envolvidos

- [`src/app/painel/perfil/page.tsx`](../src/app/painel/perfil/page.tsx)
- [`src/componentes/painel/cabecalho-pagina.tsx`](../src/componentes/painel/cabecalho-pagina.tsx), que já aceita `acao`;
- [`src/componentes/painel/navegacao-painel.tsx`](../src/componentes/painel/navegacao-painel.tsx), apenas para preservar/documentar os cinco itens;
- testes E2E autenticados.

### Passos de correção

1. criar um `Link` para `/painel/integracoes` com ícone `BlocksIcon` e rótulo visível;
2. passá-lo pela propriedade `acao` de `CabecalhoPagina` em todas as saídas da página de perfil, inclusive estados de erro ou perfil ainda não criado;
3. garantir que o botão ocupe largura adequada no celular e não dependa somente do ícone;
4. manter o link existente do desktop;
5. manter exatamente cinco itens na barra móvel;
6. adicionar um teste de navegação autenticado.

### Testes obrigatórios

- viewport de 320 px: o botão aparece inteiro e pode ser tocado;
- viewport de 390 px: Perfil → Integrações abre a rota correta;
- teclado: o link recebe foco visível e Enter o ativa;
- leitor de tela: nome acessível é “Integrações opcionais”;
- desktop: o link lateral continua funcionando;
- rota ativa: a tela de integrações identifica seu estado corretamente;
- usuário sem sessão não consegue abrir a rota privada.

Para o E2E autenticado, usar uma conta Clerk exclusiva de teste, arquivo `storageState` ignorado pelo Git e banco isolado:

```bash
PLAYWRIGHT_STORAGE_STATE=testes/e2e/.auth/profissional.json npm run test:e2e
```

### Critérios de aceite

- [ ] Um usuário de celular chega a integrações sem digitar URL.
- [ ] A barra inferior continua com cinco itens.
- [ ] O alvo de toque e o foco são acessíveis.
- [ ] O teste autenticado passa em 320 px e 390 px.
- [ ] Nenhuma rota ou API fictícia foi criada.

### Rollback

Reverter somente o link do cabeçalho se ele causar problema visual. Não adicionar uma sexta aba como rollback improvisado; redesenhar o ponto de acesso com teste mobile.

---

## 18. BUG-11 — Construir URLs do Stripe no servidor

### Situação

**A validação atual protege contra redirecionamento malicioso.** Ela aceita somente URLs com a mesma origem exata de `NEXT_PUBLIC_APP_URL`. O erro local ocorre quando o navegador usa `127.0.0.1`, `localhost` ou IP da rede e a variável contém outro deles.

Afrouxar essa comparação com `includes`, `endsWith` ou confiar cegamente em `Host`/`X-Forwarded-Host` abriria uma vulnerabilidade de redirecionamento.

### Decisão escolhida

O cliente não enviará mais URLs completas. O servidor conhece a origem canônica e monta caminhos fixos para sucesso, cancelamento e portal.

### Arquivos envolvidos

- [`src/modulos/assinaturas/acoes.ts`](../src/modulos/assinaturas/acoes.ts)
- [`src/modulos/assinaturas/contratos.ts`](../src/modulos/assinaturas/contratos.ts)
- [`src/modulos/assinaturas/esquemas.ts`](../src/modulos/assinaturas/esquemas.ts)
- [`src/modulos/assinaturas/componentes/painel-assinatura.tsx`](../src/modulos/assinaturas/componentes/painel-assinatura.tsx)
- [`testes/unitarios/acoes-assinaturas.test.ts`](../testes/unitarios/acoes-assinaturas.test.ts)
- [`.env.example`](../.env.example)

### Contrato final recomendado

- `iniciarCheckoutAssinaturaAction` não recebe `urlSucesso` nem `urlCancelamento` do navegador;
- `abrirPortalAssinaturaAction` não recebe `urlRetorno` do navegador;
- uma função servidor valida `NEXT_PUBLIC_APP_URL` uma vez e retorna a origem canônica;
- o servidor monta somente estes caminhos:
  - `/painel/assinatura?resultado=sucesso`;
  - `/painel/assinatura?resultado=cancelado`;
  - `/painel/assinatura`.

Exemplo:

```ts
function obterOrigemAplicacao(): URL {
  const valor = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!valor) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A origem da aplicação não está configurada.",
    );
  }

  const url = new URL(valor);
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A origem da aplicação é inválida.",
    );
  }
  return url;
}
```

O código real também deve exigir HTTPS em produção, permitindo HTTP apenas para loopback no desenvolvimento.

### Configuração por ambiente

- desenvolvimento em `localhost`: `NEXT_PUBLIC_APP_URL=http://localhost:3000`;
- desenvolvimento em `127.0.0.1`: usar exatamente `http://127.0.0.1:3000`;
- teste em celular na rede: usar o IP e a porta exatos enquanto durar o teste e reiniciar o servidor;
- preview: usar a URL fixa daquele preview se checkout for testado nele;
- produção: usar somente a origem pública HTTPS canônica.

Se o produto realmente precisar aceitar várias origens simultâneas, criar uma variável somente do servidor com lista de origens exatas. Não usar curingas e não aceitar domínios por sufixo.

### Testes obrigatórios

- origem configurada corretamente gera as três URLs esperadas;
- variável ausente falha antes de chamar Stripe;
- URL configurada com caminho, query ou fragmento é rejeitada;
- HTTP externo em produção é rejeitado;
- `https://app.exemplo.com.evil.test` é rejeitado;
- `https://app.exemplo.com@evil.test` é rejeitado;
- protocolo ou porta diferentes são rejeitados;
- o cliente Stripe simulado recebe somente URLs construídas pelo servidor;
- nenhum input da Server Action contém URL de retorno.

### Critérios de aceite

- [ ] O checkout abre na origem canônica correta.
- [ ] Sucesso, cancelamento e portal voltam para caminhos fixos.
- [ ] O navegador não controla uma URL completa enviada ao Stripe.
- [ ] Configuração incorreta falha de modo claro e seguro.
- [ ] Testes de origem maliciosa passam.

### Rollback

Reverter contrato, componente, schema e testes no mesmo commit. Se o checkout de produção falhar, desabilitar temporariamente o botão e corrigir a origem; não relaxar a validação.

---

## 19. BUG-12 — Separar duração do atendimento e ocupação da agenda

### Situação

**Confirmado.** Hoje `duracaoTotalMinutos` soma `duracaoMinutos + intervaloAposMinutos`. Essa soma é correta para bloquear a agenda, mas incorreta quando a interface chama o valor de “Tempo previsto” do atendimento.

Exemplo:

- serviço: 45 minutos;
- intervalo após o serviço: 15 minutos;
- cliente deve ver: **45 minutos de atendimento**;
- agenda deve bloquear: **60 minutos**.

Mudar apenas o texto da tela não resolve a ambiguidade. O modelo em memória e os contratos precisam ter dois nomes explícitos.

### Arquivos envolvidos

- [`src/modulos/servicos/index.ts`](../src/modulos/servicos/index.ts)
- [`src/modulos/agenda/index.ts`](../src/modulos/agenda/index.ts)
- [`src/modulos/agenda/contratos.ts`](../src/modulos/agenda/contratos.ts)
- [`src/modulos/agenda/consultas.ts`](../src/modulos/agenda/consultas.ts)
- [`src/modulos/agenda/ciclo-reserva.ts`](../src/modulos/agenda/ciclo-reserva.ts)
- [`src/modulos/agenda/componentes/fluxo-reserva.tsx`](../src/modulos/agenda/componentes/fluxo-reserva.tsx)
- testes unitários de serviços, agenda e fluxo de reserva;
- fixtures E2E que usam `duracaoTotalMinutos`.

### Novos conceitos

Em `ResumoCombinacaoServicos`:

```ts
type ResumoCombinacaoServicos = Readonly<{
  quantidadeServicos: number;
  duracaoAtendimentoMinutos: number;
  duracaoOcupacaoAgendaMinutos: number;
  precoTotalCentavos: number;
  valorAntecipadoCentavos: number;
  tipoLocal: TipoLocal;
}>;
```

Regras de cálculo:

```text
duracaoAtendimentoMinutos
  = soma de servico.duracaoMinutos

duracaoOcupacaoAgendaMinutos
  = soma de (servico.duracaoMinutos + servico.intervaloAposMinutos)
```

### Onde usar cada valor

| Local | Valor correto |
|---|---|
| Texto “Tempo previsto” para o cliente | `duracaoAtendimentoMinutos` |
| Geração dos horários disponíveis | `duracaoOcupacaoAgendaMinutos` |
| Cálculo de `Reserva.fim` | `duracaoOcupacaoAgendaMinutos` |
| Verificação de bloqueio e sobreposição | `duracaoOcupacaoAgendaMinutos` |
| Resumo interno do profissional | Mostrar atendimento e, quando útil, intervalo separadamente. |
| Snapshot de cada serviço na reserva | Manter `duracaoMinutos` e `intervaloAposMinutos` separados. |

### Contrato público recomendado

Renomear `HorarioDisponivelDTO.duracaoTotalMinutos` para `duracaoAtendimentoMinutos`. O cliente não precisa recalcular a ocupação. O servidor usa `duracaoOcupacaoAgendaMinutos` para gerar `inicio` e `fim`.

Se algum consumidor precisar dos dois valores, expor os dois com nomes claros; nunca voltar ao nome genérico `duracaoTotalMinutos`.

### Passos de correção

1. escrever os testes 45 + 15 antes de mudar o código;
2. alterar `ResumoCombinacaoServicos` e seu redutor;
3. renomear a entrada de `gerarHorariosDisponiveis` para `duracaoOcupacaoAgendaMinutos`;
4. atualizar `consultas.ts` para usar ocupação ao gerar slots e atendimento no DTO;
5. atualizar `ciclo-reserva.ts` para calcular `fim` com ocupação;
6. atualizar o componente público para mostrar atendimento;
7. atualizar contratos, fixtures e testes usando a ajuda do TypeScript;
8. procurar o nome antigo:

   ```bash
   rg -n "duracaoTotalMinutos" src testes
   ```

9. cada ocorrência restante precisa ser justificada ou removida;
10. executar teste concorrente, pois `fim` participa da constraint de sobreposição.

### Migração de banco

Não é necessária. `ServicoReserva` já guarda `duracaoMinutos` e `intervaloAposMinutos` separadamente, e `Reserva.fim` deve continuar representando o fim da ocupação da agenda.

### Testes obrigatórios

- um serviço 45 + 15 → atendimento 45, ocupação 60;
- dois serviços 30 + 10 e 60 + 15 → atendimento 90, ocupação 115;
- intervalo zero → atendimento e ocupação iguais;
- combinação vazia continua inválida;
- serviço inválido continua rejeitado;
- a interface mostra 45 no primeiro exemplo;
- um novo horário não pode começar durante os 15 minutos de intervalo;
- o próximo horário pode começar exatamente no fim da ocupação;
- a reserva persistida possui `fim` 60 minutos depois do início no primeiro exemplo.

### Critérios de aceite

- [ ] O cliente vê apenas a duração real do atendimento.
- [ ] A agenda continua bloqueada durante o intervalo posterior.
- [ ] O nome genérico antigo não permanece em contratos ambíguos.
- [ ] Não houve mudança destrutiva no banco.
- [ ] Unitários, integração, concorrência e E2E passam.

### Rollback

Reverter cálculo, contratos e interface juntos. Nunca reverter só a interface ou só o servidor, pois isso cria incompatibilidade entre o payload e o componente.

---

## 20. BUG-13 — Remover `createRouteMatcher` sem abrir o painel

### Situação

**Confirmado.** O proxy usa uma API que o guia de migração do Clerk orienta substituir por verificações em cada recurso. O perigo é remover `createRouteMatcher` e acreditar que o layout sozinho protege tudo.

Layouts podem ser reutilizados durante navegação e Server Actions podem ser chamadas diretamente pelo identificador. Por isso, páginas, route handlers e ações privadas precisam se defender no servidor.

### Arquivos envolvidos

- [`src/proxy.ts`](../src/proxy.ts)
- [`src/app/painel/layout.tsx`](../src/app/painel/layout.tsx)
- todas as páginas em [`src/app/painel`](../src/app/painel)
- [`src/compartilhado/autenticacao.ts`](../src/compartilhado/autenticacao.ts)
- [`src/compartilhado/acesso-profissional.ts`](../src/compartilhado/acesso-profissional.ts)
- arquivos `acoes.ts` dos módulos privados;
- [`eslint.config.mjs`](../eslint.config.mjs), caso o plugin de lint do Clerk seja adotado;
- testes E2E autenticados e testes de autorização.

### Inventário mínimo de recursos privados

Páginas:

- `/painel`;
- `/painel/agenda`;
- `/painel/assinatura`;
- `/painel/integracoes`;
- `/painel/perfil`;
- `/painel/servicos`.

Ações que alteram ou leem dados do profissional precisam continuar chamando `exigirUsuarioAutenticado` ou `exigirPerfilProfissional`, incluindo:

- gestão de grade, bloqueios, agenda e decisões de reserva;
- checkout e portal de assinatura;
- conexão, estado, ativação e desconexão do WhatsApp;
- criação/edição de perfil profissional;
- criação/edição de serviços;
- atalho de WhatsApp com origem profissional.

Ações públicas, como consultar perfil, calcular horários e criar reserva, continuam públicas, mas mantêm validação, rate limit, Turnstile/idempotência e autorização por token quando aplicável.

### Sequência segura da migração

1. adicionar `await auth.protect()` no início de cada página privada de servidor;
2. adicionar a mesma proteção ao layout como defesa adicional, sem usá-lo como única barreira;
3. revisar cada arquivo com `"use server"` e classificar cada função como pública ou privada;
4. para função privada, manter a proteção dentro da própria função, mesmo que a página chamadora seja privada;
5. manter verificações de propriedade dos registros: autenticar não significa poder editar dados de outro profissional;
6. revisar route handlers privados, se existirem, com a mesma regra;
7. criar testes de acesso sem sessão e acesso cruzado;
8. somente depois remover `createRouteMatcher` e o callback condicional do proxy;
9. manter `clerkMiddleware` ativo, agora responsável também pela CSP de BUG-06;
10. manter `config.matcher` para que o Clerk esteja disponível nos recursos necessários.

Exemplo em uma página:

```ts
import { auth } from "@clerk/nextjs/server";

export default async function PaginaPrivada() {
  await auth.protect();
  // restante da página
}
```

### Lint preventivo

Avaliar a instalação de `@clerk/eslint-plugin` na versão compatível e a regra `require-auth-protection`. Como isso adiciona uma dependência, só manter o plugin se ele entender o padrão de helpers do projeto e não gerar uma lista permanente de falsos positivos.

Mesmo com lint, testes de autorização continuam obrigatórios.

### Testes obrigatórios

- sem sessão, cada página privada redireciona para entrada;
- sem sessão, uma Server Action privada não executa banco e retorna erro seguro;
- com sessão, todas as páginas abrem;
- profissional A não lê nem altera recursos do profissional B;
- token público de reserva permite apenas as operações públicas previstas;
- chamar uma Action diretamente, sem passar pela página, continua protegido;
- logout invalida o acesso em nova navegação e nova chamada ao servidor;
- rotas públicas continuam abertas.

### Critérios de aceite

- [ ] `createRouteMatcher` não aparece mais no projeto.
- [ ] `clerkMiddleware` continua configurado.
- [ ] Cada recurso privado possui proteção no servidor.
- [ ] Verificações de propriedade continuam existindo.
- [ ] Os testes cobrem usuário ausente, usuário correto e usuário de outro perfil.
- [ ] O E2E autenticado usa `PLAYWRIGHT_STORAGE_STATE` e banco isolado.

### Rollback

Se a migração causar acesso indevido, bloquear o deploy e restaurar temporariamente o matcher antigo junto das proteções novas. Não remover as proteções por recurso. Corrigir o comportamento antes de tentar simplificar novamente o proxy.

---

## 21. BUG-14 — Validar o atalho do WhatsApp contra bloqueio de popup

### Situação

**A correção central já está no código atual.** `window.open("about:blank", "_blank")` é chamado de forma síncrona, antes de `startTransition` e antes do `await`. Depois, o resultado assíncrono navega a janela; se o navegador bloqueou o popup, o código usa a aba atual; se a Action falha, fecha a janela vazia.

A descrição do catálogo afirma que a abertura ocorre depois da espera assíncrona, mas isso não corresponde aos dois componentes atuais.

### Arquivos envolvidos

- [`src/modulos/agenda/componentes/agenda-profissional.tsx`](../src/modulos/agenda/componentes/agenda-profissional.tsx)
- [`src/modulos/agenda/componentes/painel-reserva-cliente.tsx`](../src/modulos/agenda/componentes/painel-reserva-cliente.tsx)
- possível helper compartilhado;
- testes de componente/E2E.

### Trabalho necessário

1. não mover `window.open` para dentro da função assíncrona;
2. adicionar teste para popup permitido;
3. adicionar teste simulando `window.open` retornando `null`;
4. adicionar teste em que a Action falha e a janela vazia é fechada;
5. testar profissional abrindo conversa com cliente;
6. testar cliente abrindo conversa com profissional;
7. se houver duplicação difícil de manter, extrair um helper pequeno com o comportamento comum;
8. tratar exceção ao navegar a janela e cair para `window.location.assign`;
9. confirmar que a URL retornada pelo servidor usa protocolo e domínio permitidos (`https://wa.me/...`).

### Matriz de teste

| Cenário | Resultado esperado |
|---|---|
| Popup permitido e Action com sucesso | A nova aba sai de `about:blank` e abre o WhatsApp. |
| Popup bloqueado e Action com sucesso | A aba atual abre o WhatsApp. |
| Popup permitido e Action com erro | A aba vazia fecha e a mensagem aparece. |
| Popup bloqueado e Action com erro | Nenhuma aba vazia existe; a mensagem aparece. |
| Usuário clica duas vezes | O botão fica pendente/desabilitado ou as ações não criam efeito incorreto. |
| Safari iOS real | Um dos dois caminhos abre o WhatsApp sem deixar aba vazia. |

### Critérios de aceite

- [ ] Os quatro cenários principais estão automatizados.
- [ ] O teste manual passa em Safari/iOS e Chrome com popup bloqueado.
- [ ] Nenhuma aba `about:blank` fica abandonada após erro.
- [ ] O fallback para a aba atual funciona.
- [ ] O padrão síncrono atual não foi trocado por abertura após `await`.

### Rollback

Se a extração de helper causar regressão, voltar aos dois blocos atuais e manter os testes. O comportamento existente é preferível a uma abstração quebrada.

---

## 22. BUG-15 — Remover diretórios vazios de Google Agenda

### Situação

**Limpeza local de baixo risco.** Existem diretórios vazios em integração Google. Git não versiona diretórios vazios; logo, eles podem ter sido criados por uma ferramenta local e não representam uma rota implantada.

O projeto declara explicitamente que Google Agenda está fora do MVP.

### Caminhos a conferir

- `src/app/api/integracoes/google/`
- `src/modulos/integracoes/google/`

### Passos de limpeza

1. conferir que não há arquivos, inclusive ocultos:

   ```bash
   find src/app/api/integracoes/google src/modulos/integracoes/google \
     -mindepth 1 -print
   ```

2. procurar referências de runtime:

   ```bash
   rg -n "IntegracaoGoogle|googleEventId|Google Agenda|Google Calendar" \
     src prisma README.md Planejamento
   ```

3. confirmar que as únicas referências restantes são documentação de fora do MVP, teste de ausência ou migração antiga;
4. remover somente diretórios comprovadamente vazios:

   ```bash
   rmdir src/app/api/integracoes/google
   rmdir src/modulos/integracoes/google
   ```

5. não usar `rm -rf`;
6. remover variáveis Google antigas do `.env` local se não houver uso, sem mostrar valores;
7. tratar a tabela antiga `IntegracaoGoogleAgenda` no runbook de banco, não por código TypeScript.

### Critérios de aceite

- [ ] Os diretórios vazios não existem mais localmente.
- [ ] Não há route handler Google no runtime.
- [ ] Não há variáveis Google ativas sem uso.
- [ ] README e Arquitetura continuam dizendo que Google Agenda está fora do MVP.
- [ ] Build e testes continuam passando.

### Rollback

Não há conteúdo para restaurar. Se um diretório voltar a ser necessário no futuro, ele será criado junto com arquivos reais, contrato, testes e decisão de produto.

---

## 23. BUG-16 — Não adicionar validação GET da Meta ao webhook Evolution

### Situação

**Item não aplicável.** A rota atual recebe webhooks da Evolution API. O desafio `hub.challenge` por GET pertence à Meta Cloud API, que está explicitamente fora do runtime do MVP.

Adicionar um handler Meta nessa rota misturaria dois fornecedores, exigiria outro segredo e aumentaria a superfície de ataque sem atender uma função usada pelo produto.

### Arquivos envolvidos

- [`src/app/api/webhooks/whatsapp/route.ts`](../src/app/api/webhooks/whatsapp/route.ts)
- [`README.md`](../README.md)
- [`Planejamento/Arquitetura.md`](Arquitetura.md)
- testes do webhook Evolution.

### Tratamento correto

1. manter apenas `POST` na rota atual;
2. manter autenticação por segredo da integração Evolution;
3. remover variáveis antigas da Meta do `.env` local, depois de provar que não há referências;
4. criar um teste HTTP para GET sem handler;
5. esperar status 405 `Method Not Allowed`;
6. manter os testes de POST da Evolution;
7. registrar BUG-16 como “não aplicável ao escopo atual”.

Se Meta Cloud API entrar no produto no futuro, abrir uma decisão/PRD separada, criar outro módulo e outra rota. Não reutilizar silenciosamente o contrato da Evolution.

### Critérios de aceite

- [ ] GET no endpoint atual retorna 405.
- [ ] POST Evolution autenticado continua funcionando.
- [ ] `hub.challenge` e token Meta não aparecem no runtime.
- [ ] Documentação continua coerente com a Evolution como único adaptador.
- [ ] O item foi encerrado como fora de escopo, não como defeito pendente.

### Rollback

Não há mudança de runtime prevista. Se um handler GET tiver sido adicionado por engano, removê-lo junto das variáveis e testes Meta correspondentes.

---

## 24. BUG-17 — Configurar um domínio real no Resend

### Situação

**Bloqueio de produção confirmado.** O domínio de teste `resend.dev` permite uso limitado e não serve como remetente geral da aplicação. O produto precisa verificar um domínio próprio antes de enviar lembretes a clientes reais.

### Arquivos e sistemas envolvidos

- painel do Resend;
- provedor DNS do domínio;
- segredos/configuração da Vercel;
- `.env` local, nunca versionado;
- [`src/compartilhado/resend.ts`](../src/compartilhado/resend.ts)
- [`src/modulos/notificacoes/processar-lembretes.ts`](../src/modulos/notificacoes/processar-lembretes.ts)
- [`testes/unitarios/integracoes-http.test.ts`](../testes/unitarios/integracoes-http.test.ts)
- [`testes/unitarios/notificacoes-entregas.test.ts`](../testes/unitarios/notificacoes-entregas.test.ts)

### Domínio recomendado

Usar um subdomínio dedicado, por exemplo:

```text
notificacoes.seu-dominio.com
```

Remetente de exemplo:

```dotenv
RESEND_FROM_EMAIL="agendaJá <reservas@notificacoes.seu-dominio.com>"
```

O domínio exato depende do domínio comprado pelo projeto. Não copiar o exemplo literalmente.

### Configuração DNS passo a passo

1. adicionar o subdomínio no painel do Resend;
2. copiar os registros SPF e DKIM exatamente como o Resend exibir;
3. criar esses registros no provedor DNS;
4. não duplicar um registro SPF existente; combinar conforme a orientação do provedor;
5. adicionar DMARC em modo de observação se o domínio ainda não possuir política;
6. aguardar propagação;
7. clicar em verificar no Resend;
8. exigir estado `Verified` antes de configurar produção;
9. criar uma API key exclusiva por ambiente;
10. salvar `RESEND_API_KEY`, `RESEND_FROM_EMAIL` e `SUPPORT_EMAIL` no gerenciador de segredos;
11. manter `RESEND_SIMULATION_ENABLED=false` em produção.

### Proteção no código

Depois de extrair e validar o e-mail do remetente, rejeitar `@resend.dev` quando `NODE_ENV === "production"`.

Comportamento esperado:

- desenvolvimento com simulação explícita → retorna identificador simulado;
- desenvolvimento com credenciais reais → usa o remetente configurado;
- produção sem configuração → falha fechada;
- produção com `@resend.dev` → falha fechada antes de chamar a API;
- produção com domínio verificado → chama Resend normalmente.

Não criar fallback automático para `onboarding@resend.dev`.

### Testes automatizados obrigatórios

- formato simples `usuario@dominio` é aceito;
- formato `Nome <usuario@dominio>` é aceito;
- endereço inválido é rejeitado;
- `@resend.dev` é rejeitado em produção;
- simulação só funciona em desenvolvimento;
- API indisponível gera `INTEGRACAO_INDISPONIVEL`;
- idempotency key é enviada;
- resposta sem identificador é rejeitada;
- nenhum segredo aparece no erro ou log.

### Teste real obrigatório

Em homologação ou produção controlada:

1. enviar para um endereço externo do Gmail;
2. enviar para um segundo provedor, como Outlook;
3. confirmar recebimento e pasta de spam;
4. conferir no cabeçalho do e-mail que SPF e DKIM passaram;
5. conferir o identificador no painel do Resend;
6. executar o fluxo de lembrete de reserva;
7. confirmar o horário previsto pelo produto;
8. confirmar que repetir o cron não envia duplicado;
9. testar endereço inválido e observar a falha registrada.

Observação: a arquitetura atual registra uma diferença conhecida entre o agendamento antecipado de e-mail no Resend e o processamento diário do WhatsApp. O aceite deve seguir a regra documentada do produto, não presumir que os dois canais têm o mesmo relógio interno.

### Critérios de aceite

- [ ] O domínio aparece como verificado no Resend.
- [ ] SPF e DKIM passam em mensagens reais.
- [ ] `@resend.dev` é impossível em produção.
- [ ] Dois provedores externos receberam o teste.
- [ ] O lembrete real ficou registrado em `EntregaNotificacao`.
- [ ] Repetir o cron não duplicou a mensagem.
- [ ] Há um remetente e um endereço de suporte reconhecíveis pelo cliente.

### Rollback

Pausar o canal de e-mail/cron, manter as entregas pendentes registradas e corrigir DNS ou credenciais. Não voltar para `onboarding@resend.dev` em produção e não marcar entregas como enviadas sem confirmação do provedor.

---

## 25. Infraestrutura obrigatória para E2E autenticado

Os testes públicos existentes já podem rodar sem sessão. Os fluxos de BUG-06, BUG-10 e BUG-13 no painel dependem de uma sessão Clerk; BUG-03 e BUG-14 também ganham cobertura complementar no navegador. Para não deixar isso como uma pendência vaga, o trabalho de teste precisa incluir:

1. uma instância Clerk de teste separada da produção;
2. uma conta profissional de teste sem dados reais;
3. um banco PostgreSQL isolado para E2E;
4. um passo de autenticação que salve o `storageState` em `testes/e2e/.auth/profissional.json`;
5. a pasta `.auth` no `.gitignore`;
6. `PLAYWRIGHT_STORAGE_STATE` apontando para esse arquivo;
7. limpeza ou recriação do banco antes de cada suíte;
8. nunca reutilizar o Neon principal nos testes automatizados.

Enquanto essa infraestrutura não existir, BUG-06, BUG-10 e BUG-13 podem estar implementados, mas não devem ser declarados totalmente homologados no navegador autenticado.

---

## 26. Plano de commits pequenos e reversíveis

Não é obrigatório usar exatamente estes títulos, mas a separação evita misturar responsabilidades:

1. `test(infra): registrar gates em node 24`
2. `fix(db): reconciliar historico e entregas no neon`
3. `fix(db): ativar protecao contra reservas sobrepostas`
4. `test(db): cobrir backfills imutabilidade e concorrencia`
5. `fix(auth): proteger recursos sem createRouteMatcher`
6. `fix(security): gerar csp compativel com clerk`
7. `fix(agenda): serializar consultas da transacao`
8. `fix(public): responder 404 antes do streaming`
9. `fix(stripe): construir retornos no servidor`
10. `fix(agenda): separar atendimento de ocupacao`
11. `fix(mobile): expor integracoes pelo perfil`
12. `test(whatsapp): cobrir popup e fallback`
13. `chore(integracoes): remover diretorios google vazios`
14. `test(webhook): manter meta fora do endpoint evolution`
15. `fix(email): exigir remetente verificado em producao`

Regras de commit:

- um commit só deve conter arquivos ligados ao seu título;
- antes de adicionar arquivos, conferir `.gitignore`;
- não incluir `.env`, dumps, storageState, screenshots com dados ou exports do banco;
- executar `git diff --check` antes de cada commit;
- não usar `git add .` em um diretório de trabalho com alterações paralelas sem revisar a lista.

---

## 27. Comandos finais de validação

### 27.1 Qualidade local

Com Node 24:

```bash
nvm use
npm run secrets:scan
npm run lint
npm run typecheck
npm run prisma:validate
npm run test
npm run build
git diff --check
```

Ou, para o conjunto já agrupado:

```bash
npm run secrets:scan
npm run check
git diff --check
```

### 27.2 PostgreSQL real

```bash
npm run test:integracao
```

Com depreciações transformadas em erro:

```bash
NODE_OPTIONS=--throw-deprecation npm run test:integracao
```

### 27.3 Navegador público

```bash
npm run test:e2e
```

### 27.4 Navegador autenticado

```bash
PLAYWRIGHT_STORAGE_STATE=testes/e2e/.auth/profissional.json \
  npm run test:e2e
```

### 27.5 Banco de homologação e produção

Depois da reconciliação:

```bash
npx prisma migrate status
npx prisma migrate diff \
  --from-config-datasource \
  --to-schema prisma/schema.prisma \
  --exit-code
```

Também executar as consultas separadas para extensão, constraint, gatilho, reservas sem histórico, notificações sem entrega e sobreposições ativas.

---

## 28. Smoke test final depois do deploy

Executar em homologação primeiro e em produção controlada depois:

1. abrir página inicial;
2. buscar um profissional;
3. abrir um slug válido e um inválido;
4. criar uma reserva sem cobrança antecipada;
5. criar uma reserva com cobrança antecipada;
6. tentar reservar o mesmo horário simultaneamente;
7. confirmar, recusar, remarcar, cancelar e concluir reservas de teste;
8. abrir um token válido e um inválido;
9. conferir os eventos de `HistoricoReserva`;
10. executar cron de lembrete com token correto e incorreto;
11. conferir `EntregaNotificacao` por canal;
12. entrar e abrir cada página do painel;
13. tentar abrir uma página e uma Action privadas sem sessão;
14. acessar integrações em viewport 320 px;
15. abrir WhatsApp com popup permitido e bloqueado;
16. abrir checkout e portal Stripe em modo de teste;
17. conferir CSP e console do navegador;
18. enviar e-mail real por domínio verificado;
19. receber e responder mensagem na Evolution real;
20. observar logs e erros por pelo menos 30 minutos.

Usar contas, serviços e reservas identificados como teste. Remover ou cancelar esses dados depois conforme a política do ambiente, preservando a trilha de auditoria quando exigido.

---

## 29. Matriz de encerramento sem pontas soltas

Um item só muda para “concluído” quando todas as colunas aplicáveis tiverem evidência.

| ID | Código/configuração | Unitário | Integração real | E2E/manual | Produção/homologação | Rollback testado | Estado |
|---|---|---|---|---|---|---|---|
| BUG-01 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | Pendente |
| BUG-02 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | Pendente |
| BUG-03 | [ ] | [ ] | N/A | [ ] | N/A | N/A | Pendente |
| BUG-04 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | Pendente |
| BUG-05 | [ ] | [ ] | [ ] | N/A | [ ] | [ ] | Pendente |
| BUG-06 | [ ] | [ ] | N/A | [ ] | [ ] | [ ] | Pendente |
| BUG-07 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | Pendente |
| BUG-08 | [ ] | [ ] | [ ] | N/A | [ ] | [ ] | Pendente |
| BUG-09 | [ ] | [ ] | N/A | [ ] | [ ] | [ ] | Pendente |
| BUG-10 | [ ] | [ ] | N/A | [ ] | [ ] | [ ] | Pendente |
| BUG-11 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | Pendente |
| BUG-12 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | Pendente |
| BUG-13 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | Pendente |
| BUG-14 | [ ] | [ ] | N/A | [ ] | [ ] | [ ] | Pendente |
| BUG-15 | [ ] | N/A | N/A | N/A | [ ] | N/A | Pendente |
| BUG-16 | [ ] | [ ] | [ ] | N/A | [ ] | N/A | Pendente |
| BUG-17 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | Pendente |

Para itens reclassificados como falso positivo ou fora de escopo, “código/configuração” significa registrar a decisão e adicionar a proteção de regressão indicada; não significa criar uma alteração artificial.

---

## 30. Definição de pronto do conjunto inteiro

O catálogo inteiro estará resolvido somente quando:

- [ ] os 17 itens tiverem uma conclusão registrada;
- [ ] as cinco migrações pendentes estiverem reconciliadas com segurança;
- [ ] `migrate status` estiver limpo;
- [ ] `migrate diff --exit-code` retornar 0;
- [ ] histórico, entrega, constraint GiST e gatilho estiverem ativos;
- [ ] não houver reserva ativa sobreposta;
- [ ] Node 24 estiver alinhado em local, CI e deploy;
- [ ] o warning do `pg` tiver causa comprovada e não aparecer com `--throw-deprecation`;
- [ ] a autenticação estiver protegida em cada recurso privado;
- [ ] uma única CSP estiver validada em relatório e depois em modo ativo;
- [ ] páginas inexistentes responderem 404 real;
- [ ] Stripe construir retornos no servidor;
- [ ] cliente e agenda usarem durações semanticamente corretas;
- [ ] integrações forem acessíveis no celular;
- [ ] popup do WhatsApp passar pela matriz de navegadores;
- [ ] Evolution real passar por conexão, webhook, idempotência e reconexão;
- [ ] Resend usar domínio verificado e entregar para dois provedores externos;
- [ ] Meta e Google continuarem fora do MVP sem código morto;
- [ ] `npm run secrets:scan`, `npm run check`, integração e E2E passarem;
- [ ] os fluxos autenticados tiverem `storageState` e banco isolado;
- [ ] os smoke tests pós-deploy passarem;
- [ ] o caminho de rollback do banco tiver sido ensaiado;
- [ ] não houver segredos ou dados pessoais no Git.

Passar apenas nos testes locais não autoriza a afirmação de “pronto para produção”. Neon real, Clerk autenticado, Stripe em modo de teste, Evolution real, DNS/Resend e o ambiente de deploy possuem gates separados.

---

## 31. Referências técnicas oficiais

- Next.js — `error.tsx`, `retry()` e `reset()`: <https://nextjs.org/docs/app/api-reference/file-conventions/error>
- Next.js — `notFound()`: <https://nextjs.org/docs/app/api-reference/functions/not-found>
- Next.js — streaming de `loading.tsx`: <https://nextjs.org/docs/app/api-reference/file-conventions/loading>
- Clerk — migração de `createRouteMatcher`: <https://clerk.com/docs/guides/development/upgrading/upgrade-guides/migrate-from-create-route-matcher>
- Clerk — CSP no Next.js: <https://clerk.com/docs/guides/secure/best-practices/csp-headers>
- Prisma — conexões e pool: <https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-pool>
- Prisma — gerenciamento de conexões: <https://docs.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections>
- Stripe — criação de Checkout Session: <https://docs.stripe.com/api/checkout/sessions/create>
- Resend — limitação de `resend.dev`: <https://resend.com/docs/knowledge-base/403-error-resend-dev-domain>
- Resend — verificação de domínio: <https://resend.com/docs/dashboard/domains/introduction>
- Node.js — situação das versões: <https://nodejs.org/en/about/previous-releases>

### Referências internas principais

- [`Catalogo-Bugs-e-Erros-Auditoria.md`](Catalogo-Bugs-e-Erros-Auditoria.md)
- [`Arquitetura.md`](Arquitetura.md)
- [`Checklist-Producao.md`](Checklist-Producao.md)
- [`O-Que-Falta-Para-Producao.md`](O-Que-Falta-Para-Producao.md)
- [`Guia-Passo-a-Passo-Evolution-API-WhatsApp.md`](Guia-Passo-a-Passo-Evolution-API-WhatsApp.md)
- [`Registro-Auditoria-Backend.md`](Registro-Auditoria-Backend.md)
