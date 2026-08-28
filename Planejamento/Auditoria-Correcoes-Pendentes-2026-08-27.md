# Auditoria das correções pendentes

**Data da verificação:** 27 de agosto de 2026

**Commit analisado:** `52b3dff` (`fix(core): resolver auditoria de bugs, seguranca e catalogo de profissoes`)

**Plano usado como referência:** `Planejamento/Plano-Resolucao-Bugs-e-Erros-Auditoria.md`

## 1. Resposta direta

Nem tudo que foi exigido no plano de resolução está concluído e comprovado.

Uma parte importante foi corrigida no código e no banco atual. Os testes locais também estão saudáveis. Porém, ainda há três tipos de pendência:

1. **Pendência real de configuração ou contrato:** algo necessário ainda não está pronto, como a Evolution real, o domínio de e-mail do Resend e a retirada completa do campo antigo de duração.
2. **Correção feita, mas não comprovada no ambiente certo:** o código parece correto, porém o teste obrigatório depende de Docker, navegador autenticado, aparelho móvel, Safari ou serviço externo real.
3. **Etapa operacional não executada:** backup/restauração, rotação de chaves, configuração da VPS, validação no domínio de produção e ensaio de rollback não podem ser confirmados apenas olhando o repositório.

Este documento é somente uma auditoria. Nenhum bug foi corrigido durante esta verificação e nenhuma linha do sistema foi modificada.

## 2. Como interpretar os status

- **Corrigido localmente:** a implementação existe e as verificações locais relevantes passaram.
- **Parcial:** existe uma correção, mas ainda falta uma parte exigida pelo plano ou a prova final.
- **Pendente:** o problema ainda depende de configuração, infraestrutura ou validação que não foi realizada.
- **Não faz parte do produto:** a funcionalidade foi deliberadamente removida ou excluída do escopo.

Uma correção presente no código não é tratada como completamente encerrada quando o próprio plano exige prova em PostgreSQL real, navegador autenticado ou fornecedor externo.

## 3. Resumo dos 17 itens

| ID | Situação encontrada | Resultado da auditoria |
| --- | --- | --- |
| BUG-01 | O banco atual contém o histórico e não há reserva sem histórico, mas faltam prova de backup/restauração, atualização a partir do banco antigo e execução real do cron. | **Parcial** |
| BUG-02 | As tabelas de notificações existem e o banco atual não tem notificação órfã, mas não há dados reais para validar o preenchimento dos canais nem execução real do cron. | **Parcial** |
| BUG-03 | O uso de `retry` foi preservado para o Next.js 16.3 e os testes locais passam. O teste novo, porém, chama a função diretamente e não simula um clique real no navegador. | **Corrigido localmente**, com teste de regressão mais fraco que o pedido |
| BUG-04 | A proteção contra sobreposição existe no PostgreSQL atual, mas a suíte de duas reservas simultâneas não pôde ser executada porque Docker não está instalado. | **Parcial** |
| BUG-05 | As consultas internas da transação foram colocadas em sequência, mas a origem do aviso não foi comprovada com rastreamento e o teste com depreciações fatais não foi executado na integração real. | **Parcial** |
| BUG-06 | Clerk foi atualizado, há uma única configuração de CSP no middleware e o modo estrito está configurado. A CSP continua somente em relatório e não foi validada no domínio de produção ou em login autenticado. | **Parcial** |
| BUG-07 | O código da integração existe, mas o ambiente atual não tem toda a configuração exigida e nenhum fluxo real de QR Code, conexão, reconexão, webhook e conversa foi comprovado. | **Pendente** |
| BUG-08 | Node.js 24 está alinhado localmente. Não foi encontrada prova equivalente para CI e configuração do projeto na Vercel. | **Parcial** |
| BUG-09 | As páginas passaram a usar `notFound()` e possuem telas de não encontrado. Não há teste HTTP ou de navegador comprovando resposta 404 antes da renderização. | **Parcial** |
| BUG-10 | O acesso às integrações foi adicionado à página de perfil sem aumentar a navegação inferior. Falta o teste autenticado em telas móveis pequenas. | **Parcial** |
| BUG-11 | As URLs do Stripe são construídas no servidor e não são mais aceitas do navegador. Os testes locais passam. | **Corrigido localmente** |
| BUG-12 | A duração de atendimento e a ocupação da agenda foram separadas, mas o nome antigo e ambíguo ainda existe como compatibilidade em DTOs e respostas. | **Parcial — ainda há contrato antigo** |
| BUG-13 | As páginas privadas chamam `auth.protect()` e as ações continuam validando o profissional. Faltam provas de navegador deslogado, ação direta sem sessão e sessão autenticada completa. | **Parcial** |
| BUG-14 | A janela do WhatsApp é aberta de forma síncrona e existe alternativa para a aba atual. Faltam os cenários automatizados e a validação em Safari real. | **Parcial** |
| BUG-15 | O runtime do Google Agenda foi removido, suas tabelas antigas não existem no banco atual e o build passa. | **Não faz parte do produto / concluído localmente** |
| BUG-16 | Não existe método `GET` na rota do webhook e a Meta Cloud API continua fora do escopo. O teste atual verifica a ausência da exportação, mas não realiza uma requisição HTTP real esperando 405. | **Concluído no comportamento, prova HTTP pendente** |
| BUG-17 | O código rejeita `resend.dev` em produção, mas o ambiente atual ainda usa esse domínio e não há domínio verificado nem envio real comprovado para Gmail e Outlook. | **Pendente** |

## 4. Evidências gerais coletadas

### 4.1 Verificações que passaram

Foram executadas sem alterar código ou gravar dados do produto:

- `npm run lint`: aprovado;
- `npm run typecheck`: aprovado;
- `npm run prisma:validate`: aprovado;
- `npm run test`: aprovado, com **33 arquivos de teste e 147 testes**;
- `npm run build`: aprovado em uma cópia temporária do commit analisado;
- `npx prisma migrate status`: informou que as 7 migrações estão aplicadas no banco atual;
- `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code`: aprovado, sem diferença entre banco e schema;
- Node.js local: `v24.20.0`, compatível com `.nvmrc` e `package.json`.

O primeiro build da cópia temporária falhou porque o cliente Prisma gerado não é versionado. Depois de disponibilizar esse mesmo cliente gerado apenas para a cópia temporária, o build terminou com sucesso. Isso não representa uma falha do código analisado.

### 4.2 Estado estrutural do banco atual

A consulta foi executada dentro de uma transação marcada como somente leitura. Ela confirmou:

- 7 migrações concluídas e nenhuma marcada como revertida;
- tabela `HistoricoReserva` existente;
- tabela `EntregaNotificacao` existente;
- tabelas antigas `MensagemProcessadaWhatsApp`, `EnvioPublico` e `IntegracaoGoogleAgenda` ausentes;
- extensão `btree_gist` existente;
- restrição `Reserva_sem_sobreposicao_ativa` existente;
- intervalo de reserva configurado como início incluído e fim excluído, representado por `[)`;
- proteção de imutabilidade de `HistoricoReserva` existente para `UPDATE` e `DELETE`;
- 1 reserva e 1 registro de histórico;
- nenhuma reserva sem histórico;
- nenhuma notificação sem entrega;
- nenhum par de reservas ativas sobrepostas.

Essa evidência confirma o estado **atual** do banco. Ela não prova, sozinha, que uma cópia antiga consegue atravessar todas as migrações, que o backup pode ser restaurado ou que duas gravações simultâneas são tratadas corretamente sob carga real.

### 4.3 Limitações confirmadas

- Docker não está instalado neste ambiente.
- Não foi encontrada uma sessão Clerk autenticada para os testes E2E privados.
- Não foi encontrada uma base de testes E2E isolada da base atual.
- Não há Vercel CLI instalada nem evidência local da versão de Node configurada no painel da Vercel.
- Não há comprovação de acesso a uma Evolution real preparada para os testes.
- Não há comprovação de um domínio verificado no Resend.
- O próprio `Planejamento/Checklist-Producao.md` ainda marca como pendentes CSP em produção, backup/restauração, concorrência PostgreSQL, Evolution real e e-mail real.

## 5. Pendências detalhadas

## BUG-01 — Reservas antigas e histórico

### O que já está correto

- O banco atual está alinhado com as migrações.
- `HistoricoReserva` existe.
- A única reserva encontrada possui histórico.
- A proteção que impede alteração ou exclusão do histórico existe.

### O que ainda falta

1. Criar um backup de uma base representativa e restaurá-lo em um ambiente separado.
2. Aplicar as migrações em um banco vazio.
3. Aplicar as migrações em uma cópia que esteja exatamente no estado das duas migrações antigas.
4. Registrar a quantidade de reservas antes e depois da atualização.
5. Executar o cron real nessa cópia e confirmar que nenhuma reserva histórica quebra o processamento.
6. Guardar a evidência do rollback ou da restauração, incluindo duração e resultado.

### Por que não pode ser encerrado ainda

O banco atual estar correto prova o resultado final, mas não prova a segurança do caminho de atualização. Se um banco antigo tiver uma combinação de dados que não existe na base atual, a migração ainda pode falhar nesse cenário.

### Critério objetivo para encerrar

- migração em banco vazio: aprovada;
- migração a partir do estado antigo: aprovada;
- contagens antes/depois: compatíveis;
- backup restaurado: aprovado;
- cron executado sobre a cópia: aprovado;
- rollback ou restauração ensaiado: aprovado.

## BUG-02 — Entregas de notificação antigas

### O que já está correto

- `EntregaNotificacao` existe.
- Não existe notificação órfã no banco atual.
- Os testes unitários do módulo de notificações passam.

### O que ainda falta

- validar uma base que realmente contenha notificações antigas;
- confirmar que cada canal anterior foi convertido corretamente;
- comparar quantidades por canal antes e depois da migração;
- executar o cron com esses dados convertidos;
- confirmar que não ocorre duplicação de e-mail ou WhatsApp.

### Limitação da evidência atual

O banco consultado possui zero notificações e zero entregas. Portanto, a ausência de órfãos é verdadeira, mas não testa o preenchimento de dados antigos.

### Critério objetivo para encerrar

Uma base de teste com notificações antigas deve ser migrada, manter as quantidades esperadas por canal e passar pelo cron sem perda nem duplicação.

## BUG-03 — Função `retry` nas telas de erro

### O que já está correto

- As telas continuam usando a função `retry`, que é o contrato esperado pelo Next.js usado no projeto.
- O botão está ligado a essa função.
- O teste unitário passa.

### Lacuna pequena de teste

O teste criado chama a função recebida diretamente. Ele não renderiza a tela e não dispara um clique real no botão. Portanto, ele protege o nome da propriedade, mas não cobre toda a interação visual pedida no plano.

### Classificação

O bug está corrigido localmente. Para cumprir literalmente todo o plano, ainda seria necessário um teste de componente ou navegador que provoque a falha, clique em “tentar novamente” e confirme uma nova tentativa.

## BUG-04 — Reservas simultâneas e sobreposição

### O que já está correto

- A restrição de exclusão existe no PostgreSQL atual.
- Ela considera o intervalo correto `[)`.
- Não foram encontradas reservas ativas sobrepostas.
- Existe uma suíte de integração que cria duas tentativas concorrentes e espera somente um sucesso.

### O que ainda falta

A suíte real não foi executada. Sem Docker, não houve um PostgreSQL isolado no qual os testes possam apagar, preparar e recriar dados sem risco para a base atual.

### Risco restante

Testes unitários e inspeção de constraint não substituem duas transações reais competindo ao mesmo tempo. Problemas de tempo e bloqueio aparecem somente nesse tipo de execução.

### Critério objetivo para encerrar

Executar `npm run test:integracao` em PostgreSQL isolado e obter aprovação de todos os cenários de concorrência, repetindo a suíte para detectar instabilidade.

## BUG-05 — Aviso de depreciação no Prisma/PostgreSQL

### O que já está correto

- As consultas que usam a mesma transação em `src/modulos/agenda/consultas.ts` foram colocadas em sequência.
- A instanciação atual do Prisma continua usando o adaptador PostgreSQL esperado.
- Lint, tipos, testes e build passam.

### O que ainda falta

- capturar novamente o aviso com rastreamento completo;
- confirmar em qual pacote e linha ele nasce;
- executar o caminho de integração que originalmente produzia o aviso;
- executar esse caminho com depreciações tratadas como erro;
- comprovar que a mudança sequencial realmente removeu o aviso, em vez de apenas diminuir a chance de ele aparecer.

### Critério objetivo para encerrar

O teste de integração deve passar com `NODE_OPTIONS=--throw-deprecation`, sem aviso de depreciação e sem falha. Até isso acontecer, há uma hipótese de correção, não uma comprovação completa da causa.

## BUG-06 — CSP e Clerk

### O que já está correto

- `@clerk/nextjs` está em versão superior à mínima pedida no plano.
- A CSP manual duplicada foi removida da configuração do Next.js.
- A CSP é configurada no middleware do Clerk.
- O modo estrito foi habilitado.
- O build passa.

### O que ainda falta

1. Confirmar por requisição que existe exatamente um cabeçalho de CSP.
2. Confirmar que cada resposta dinâmica recebe nonce novo.
3. Realizar cadastro, login, logout e navegação autenticada observando o console.
4. Revisar os relatórios gerados pelo modo `reportOnly` no domínio real.
5. Corrigir qualquer bloqueio legítimo descoberto nessa observação.
6. Trocar de modo de relatório para modo obrigatório somente depois da validação.
7. Repetir os fluxos após a ativação obrigatória.

### Atenção especial

A CSP ainda está com `reportOnly: true`. Nesse modo, violações são informadas, mas não bloqueadas. Isso é adequado para a fase de observação, porém não representa o estado final solicitado no plano.

Além disso, o E2E público passou a ignorar mensagens que contêm `ClerkProvider` e `__experimental_CheckoutProvider`. Ignorar mensagens conhecidas pode reduzir ruído, mas não comprova que a configuração do Clerk e da CSP esteja correta. A validação final precisa observar o fluxo real sem esconder um problema novo por uma regra genérica de texto.

### Critério objetivo para encerrar

- um único cabeçalho CSP por resposta;
- nonce válido e diferente entre respostas;
- fluxos Clerk sem erro relevante no console;
- relatórios de produção revisados;
- CSP obrigatória ativada;
- testes repetidos e aprovados depois da ativação.

## BUG-07 — Evolution WhatsApp real

### O que já está correto

- O código suporta configuração explícita da Evolution.
- O bot fica desligado quando não há ativação explícita.
- O projeto possui testes unitários dos principais caminhos internos.

### Pendências concretas encontradas no ambiente atual

- `EVOLUTION_API_URL`: presente;
- `EVOLUTION_API_KEY`: presente;
- `EVOLUTION_INSTANCE_NAME`: presente;
- `EVOLUTION_API_HOST_PERMITIDO`: ausente;
- `EVOLUTION_WEBHOOK_PUBLIC_URL`: ausente;
- `WHATSAPP_BOT_ENABLED`: ausente;
- `WHATSAPP_SIMULATION_ENABLED`: ausente;
- `WHATSAPP_MAX_INSTANCES`: ausente.

Os valores secretos não foram exibidos ou copiados durante a auditoria.

### O que ainda falta validar em ambiente real

1. Fixar a imagem da Evolution por versão e digest.
2. Restringir a porta ao acesso local da VPS.
3. Ativar Named Tunnel e Cloudflare Access.
4. Restringir CORS e desativar superfícies administrativas públicas.
5. Rotacionar a chave global já exposta ou compartilhada.
6. Consultar health check e `connectionState` a partir da VPS.
7. Criar uma instância de teste.
8. Gerar e ler o QR Code.
9. Confirmar conexão, pausa, reconexão e desconexão.
10. Receber um webhook real com autenticação correta.
11. Confirmar que conversa pessoal é ignorada.
12. Confirmar uma conversa válida de agendamento usando número de teste.
13. Manter a observação por 48 horas.
14. Ensaiar o rollback com o bot desligado.

### Critério objetivo para encerrar

Todos os passos acima devem possuir data, ambiente, resultado, responsável e evidência sem segredos. Até lá, não é seguro considerar a integração pronta para clientes.

## BUG-08 — Node.js em todos os ambientes

### O que já está correto

- `.nvmrc` pede Node.js 24.
- `package.json` pede Node.js `24.x`.
- o ambiente local executou a auditoria com Node.js `v24.20.0`;
- testes e build local passaram nessa versão.

### O que ainda falta

- confirmar Node.js 24 no CI;
- confirmar Node.js 24 no painel do projeto da Vercel;
- executar um deploy de prévia e registrar a versão usada durante instalação e build;
- garantir que futuros workflows não usem uma versão diferente.

### Critério objetivo para encerrar

Local, CI e Vercel devem mostrar Node.js 24 em logs recentes do mesmo commit.

## BUG-09 — Resposta 404 verdadeira

### O que já está correto

- as páginas públicas usam `notFound()` quando o recurso não existe;
- foram adicionadas telas `not-found.tsx`;
- os antigos `loading.tsx` dessas rotas foram removidos, reduzindo o risco de iniciar streaming antes da decisão;
- o build inclui as rotas públicas normalmente.

### O que ainda falta

- iniciar a aplicação em ambiente de teste isolado;
- requisitar um perfil inexistente e observar status HTTP 404;
- requisitar uma reserva inexistente e observar status HTTP 404;
- confirmar `noindex` no conteúdo/resposta aplicável;
- confirmar que erro interno não é transformado silenciosamente em “não encontrado”;
- cobrir esses casos em teste automático.

### Risco de validação

A rota de reserva pode registrar tentativa pública no banco. Por segurança, ela não foi exercitada contra a base compartilhada durante esta auditoria. O teste deve usar uma base descartável.

### Critério objetivo para encerrar

Os dois recursos inexistentes devem devolver HTTP 404 antes do conteúdo final, sem gravar dados na base real e sem mascarar erro interno como 404.

## BUG-10 — Acesso móvel às integrações

### O que já está correto

- a página de perfil oferece um acesso visível para integrações opcionais;
- o botão ocupa largura adequada em telas menores;
- a navegação inferior continua com cinco destinos, evitando sobrecarga.

### O que ainda falta

- entrar com uma sessão Clerk de teste;
- testar larguras de 320 px e 390 px;
- confirmar que o acesso é visível sem sobreposição;
- confirmar área de toque adequada;
- abrir `/painel/integracoes` por esse acesso;
- testar navegação por teclado e leitor de tela;
- registrar o teste autenticado no E2E.

### Critério objetivo para encerrar

Um teste autenticado deve provar a jornada completa em pelo menos 320 px e 390 px, sem corte, sobreposição ou elemento inacessível.

## BUG-11 — URLs de retorno do Stripe

### O que já está correto

- o navegador não escolhe mais `success_url`, `cancel_url` ou `return_url`;
- as URLs são construídas no servidor a partir da origem canônica;
- caminhos, parâmetros e fragmentos inesperados na origem são rejeitados;
- HTTP é rejeitado em produção;
- existem testes para checkout, portal e ausência da configuração;
- a suíte local passa.

### Observação de encerramento

Não foi encontrada pendência funcional no código para este bug. Ainda é recomendável validar um checkout e um retorno reais no modo de teste do Stripe, mas isso é homologação externa, não uma falha encontrada na implementação atual.

## BUG-12 — Duração do atendimento e ocupação da agenda

### O que já está correto

- a soma dos serviços separa tempo de atendimento e tempo total de ocupação;
- a criação da reserva usa a ocupação total;
- a busca de horários usa a ocupação total;
- a tela mostra a duração de atendimento;
- o teste de 45 minutos de atendimento mais 15 de intervalo resulta em 45 minutos exibidos e 60 minutos ocupados.

### Pendência concreta

O contrato antigo `duracaoTotalMinutos` continua presente como compatibilidade:

- ainda aparece em `HorarioDisponivelDTO`;
- ainda é enviado como apelido na resposta;
- a interface ainda possui fallback para esse campo;
- a entrada de horários ainda aceita esse nome opcional.

O plano pedia a retirada do nome ambíguo, depois de atualizar todos os consumidores. Portanto, a experiência principal foi corrigida, mas o contrato antigo não foi eliminado.

### Risco restante

Um consumidor futuro pode continuar entendendo `duracaoTotalMinutos` como tempo mostrado ao cliente, quando ele pode representar ocupação da agenda. Manter dois nomes para o mesmo dado prolonga a ambiguidade que causou o bug.

### O que ainda falta comprovar

- identificar todos os consumidores atuais do campo antigo;
- confirmar que nenhum cliente externo depende dele;
- remover a compatibilidade em uma mudança controlada;
- provar que o próximo horário só começa depois dos 60 minutos completos;
- provar que a tela continua exibindo somente os 45 minutos de atendimento.

### Critério objetivo para encerrar

Nenhum DTO, entrada, resposta ou componente deve usar o nome ambíguo. Os testes devem comprovar separadamente o texto mostrado ao cliente e o bloqueio completo da agenda.

## BUG-13 — Proteção das áreas privadas

### O que já está correto

- o layout privado chama `auth.protect()`;
- as seis páginas privadas também chamam `auth.protect()`;
- as Server Actions privadas continuam exigindo usuário ou perfil profissional;
- `createRouteMatcher` foi removido;
- existe teste de domínio para impedir acesso entre profissionais na suíte de integração.

### O que ainda falta

1. Abrir cada rota privada sem sessão e confirmar bloqueio/redirecionamento.
2. Chamar cada Server Action privada diretamente sem sessão e confirmar recusa.
3. Usar profissional A para tentar ler ou alterar recurso do profissional B.
4. Repetir a navegação autenticada com `storageState` dedicado do Clerk.
5. Usar uma base isolada para evitar tocar nos dados atuais.
6. Confirmar que páginas públicas continuam públicas.

### Por que os testes locais não bastam

Uma página pode estar protegida e uma ação esquecida continuar acessível diretamente. O inverso também pode acontecer. O plano pede as duas camadas, por isso a prova precisa testar rota e ação de forma independente.

### Critério objetivo para encerrar

Todas as rotas e ações privadas recusam usuário sem sessão; todas recusam acesso cruzado; rotas públicas continuam disponíveis; a suíte autenticada passa de forma reproduzível.

## BUG-14 — Abertura do WhatsApp no Safari

### O que já está correto

- `window.open("about:blank")` acontece antes da operação assíncrona;
- depois do retorno, a aba recebe a URL de `wa.me`;
- se a navegação da nova aba falhar, existe alternativa na aba atual;
- a URL final é construída no servidor.

### O que ainda falta

- teste com popup permitido;
- teste com popup bloqueado;
- teste quando a Server Action falha;
- teste de clique duplo;
- confirmação de que aba vazia é fechada quando necessário;
- validação em Safari real no macOS/iOS;
- validação em Chrome e Firefox para evitar regressão.

### Critério objetivo para encerrar

Em todos os navegadores suportados, um clique deve abrir o destino uma única vez ou usar a alternativa na aba atual, sem deixar aba vazia e sem permitir envio duplicado.

## BUG-15 — Google Agenda removido do primeiro piloto

### O que já está correto

- não existem diretórios de integração Google no runtime;
- as antigas estruturas do banco relacionadas ao Google não existem no banco atual;
- buscas no runtime não encontraram fluxo ativo do Google;
- o build passa sem essa integração.

### Classificação

Concluído localmente. Google Agenda permanece fora do primeiro piloto e não deve ser apresentado como funcionalidade disponível.

## BUG-16 — `GET` no webhook da Meta

### O que já está correto

- a rota do WhatsApp exporta somente o fluxo necessário por `POST`;
- não existe implementação de verificação Meta por `GET`;
- variáveis da Meta não estão configuradas no ambiente atual;
- a Meta Cloud API está documentada como fora do escopo.

### Lacuna de prova

O teste atual importa o módulo e confirma que não há exportação `GET`. O plano solicitava uma requisição HTTP real esperando resposta 405. O comportamento do framework tende a ser esse, mas a prova pedida ainda não foi registrada.

### Critério objetivo para encerrar toda a prova

Subir a aplicação de teste, realizar `GET /api/webhooks/whatsapp` e confirmar HTTP 405, mantendo o `POST` funcional.

## BUG-17 — Remetente real do Resend

### O que já está correto

- o código lê e valida o remetente configurado;
- produção rejeita remetente `@resend.dev`;
- existe teste unitário dessa rejeição;
- `RESEND_SIMULATION_ENABLED` está como `false` no ambiente observado.

### Pendência concreta encontrada

O `RESEND_FROM_EMAIL` do ambiente atual ainda termina em `@resend.dev`.

Isso significa que o código agora evita um envio de produção mal configurado, mas o ambiente ainda não possui a configuração final necessária para enviar e-mail de clientes.

### O que ainda falta

1. Escolher o subdomínio de envio.
2. Adicionar os registros DNS pedidos pelo Resend.
3. Esperar o domínio ficar verificado.
4. Configurar um endereço remetente desse domínio.
5. Atualizar o ambiente de pré-produção e produção.
6. Enviar mensagem real para Gmail.
7. Enviar mensagem real para Outlook.
8. Verificar caixa de entrada, spam, autenticação e links.
9. Executar o lembrete real e confirmar o horário esperado.
10. Guardar evidência sem expor endereço de cliente ou chave secreta.

### Critério objetivo para encerrar

O domínio deve aparecer como verificado, produção não deve usar `resend.dev`, Gmail e Outlook devem receber os testes, e um lembrete real deve ser entregue no horário definido pelo produto.

## 6. Ordem recomendada para finalizar as pendências

Esta ordem reduz o risco de validar uma camada sobre outra ainda incompleta:

1. **Preparar ambientes isolados:** PostgreSQL descartável, sessão Clerk de teste e domínio de pré-produção.
2. **Fechar banco e concorrência:** migração vazia, atualização antiga, backup/restauração, rollback e suíte PostgreSQL.
3. **Fechar segurança web:** CSP em relatório, autenticação privada e 404 HTTP.
4. **Retirar a ambiguidade do BUG-12:** eliminar o contrato antigo após conferir os consumidores.
5. **Validar navegadores:** mobile autenticado e popup do WhatsApp, incluindo Safari.
6. **Validar infraestrutura:** Node.js no CI/Vercel e configuração segura da VPS/Evolution.
7. **Validar fornecedores reais:** Evolution, Resend e Stripe em ambientes de teste.
8. **Ativar CSP obrigatória:** somente após revisar os relatórios e repetir os fluxos.
9. **Executar o piloto controlado:** número de teste por 48 horas, monitoramento e rollback ensaiado.

## 7. Checklist final de encerramento

O plano inteiro só pode ser marcado como concluído quando todas as caixas abaixo estiverem aprovadas com evidência recente:

- [ ] Migração aprovada em banco vazio.
- [ ] Migração aprovada a partir do estado antigo.
- [ ] Backup restaurado com sucesso.
- [ ] Rollback ou restauração ensaiado.
- [ ] Cron validado com reservas e notificações antigas.
- [ ] Concorrência PostgreSQL aprovada.
- [ ] Depreciações tratadas como erro sem falha.
- [ ] CSP única, com nonce validado.
- [ ] CSP observada em produção e depois ativada de forma obrigatória.
- [ ] Fluxos Clerk autenticados aprovados.
- [ ] Evolution real aprovada de ponta a ponta.
- [ ] Node.js 24 comprovado no local, CI e Vercel.
- [ ] Respostas HTTP 404 comprovadas para recursos ausentes.
- [ ] Acesso móvel às integrações aprovado em 320 px e 390 px.
- [x] URLs de retorno do Stripe controladas pelo servidor no código atual.
- [ ] Campo antigo `duracaoTotalMinutos` removido dos contratos.
- [ ] Rotas e ações privadas testadas sem sessão e contra acesso cruzado.
- [ ] Popup do WhatsApp aprovado em Safari, Chrome e Firefox.
- [x] Runtime do Google Agenda removido do primeiro piloto.
- [ ] Resposta HTTP 405 do `GET` do webhook comprovada por requisição real.
- [ ] Domínio Resend verificado e e-mails reais aprovados.
- [ ] Rotação de chaves e configuração segura da VPS concluídas.
- [ ] Piloto de 48 horas e rollback do bot concluídos.

## 8. Conclusão

O commit analisado melhorou de forma relevante o projeto e passou por todas as verificações locais seguras usadas nesta auditoria. Ainda assim, **não é correto afirmar que todo o plano foi concluído**.

As pendências mais claras são:

- Evolution ainda não validada em ambiente real;
- Resend ainda configurado com `@resend.dev` no ambiente observado;
- contrato antigo de duração ainda presente;
- CSP ainda somente em modo de relatório;
- testes reais de PostgreSQL bloqueados pela ausência de Docker;
- testes autenticados e móveis sem infraestrutura isolada;
- backup, restauração, rollback, CI/Vercel e serviços externos sem prova final.

Até essas comprovações existirem, os itens marcados como parciais ou pendentes devem permanecer abertos.
