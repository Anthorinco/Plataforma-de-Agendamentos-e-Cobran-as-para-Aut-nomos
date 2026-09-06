# Melhorias do bot de WhatsApp — 06/09/2026

## Alterações locais

- Menu e orientações mais claros; comandos com acentos, como INÍCIO e SERVIÇOS, são reconhecidos.
- SAIR encerra o atendimento em qualquer etapa. CANCELAR esclarece que interrompe o fluxo e não cancela uma reserva existente.
- Seleções rejeitam entradas como `1abc`, `1.5` e `1e2`.
- Datas aceitam DD/MM/AAAA e mantêm compatibilidade com AAAA-MM-DD. Dias inexistentes são rejeitados antes de consultar a agenda.
- Serviços desativados durante a conversa exigem uma nova seleção.
- A pré-reserva informa data, total, valor antecipado, instruções de cobrança e prazo real, no fuso do profissional.
- Estados das reservas aparecem em linguagem simples; pré-reservas com prazo de pagamento vencido são excluídas da consulta.
- Removida a segunda tentativa imediata no cliente HTTP. A fila existente continua responsável por tentar novamente. Isso reduz duplicações, mas não garante envio único quando o provedor aceita uma mensagem e a resposta se perde.
- `WHATSAPP_BOT_ENABLED=true` no `.env` local, que permanece ignorado pelo Git.

## Verificações reais, somente leitura

Os três containers da VPS estavam ligados. A instância retornou `open`. O webhook estava habilitado, com apenas `MESSAGES_UPSERT`, envio por evento e base64 desativados. A URL pública da Evolution retornou HTTP 200.

A integração no banco estava CONECTADA, com bot ativo, número e hash do segredo presentes e sem código de erro. Não foram alteradas reservas ou dados de clientes.

Uma requisição vazia ao webhook publicado retornou HTTP 422 (`evento_invalido`), confirmando disponibilidade e validação de entrada. Isso não substitui uma conversa real completa.

## Validação e publicação

Foram adicionados testes do fluxo e da falha de envio, incluindo casos que falharam antes das correções. Lint, TypeScript, validação Prisma, testes e build foram executados. O build precisou rodar fora das restrições do ambiente após falhar ao ler a configuração do TypeScript. A verificação de segredos não encontrou credenciais em arquivos versionáveis.

As mudanças de código ainda são locais. Não havia CLI Vercel nem credencial Vercel disponível para publicação. Nenhuma mensagem de teste foi enviada a contatos. Após publicar, validar com um número de teste autorizado: MENU → agendamento → serviços → data → horário → nome → instruções de pagamento; também conferir SAIR e consulta de reservas.

O túnel atual usa endereço temporário trycloudflare.com. Sua disponibilidade foi confirmada nesta sessão; a migração para um túnel com endereço fixo requer a configuração da conta/domínio correspondente.

Para desfazer, reverter somente as alterações desta entrega nos dois arquivos do módulo WhatsApp e seus testes; restaurar `WHATSAPP_BOT_ENABLED=false` no ambiente local se necessário. Não houve migração de banco nem mudança de containers.

## Desempenho: medições e ajustes adicionais

Medições somente leitura em 06/09/2026, antes da publicação das melhorias:

- 22 entregas concluídas nos últimos sete dias. A diferença média entre os horários gravados de recebimento e processamento foi de 942 ms.
- 21 entregas apresentaram aproximadamente 7,9–10,3 segundos entre criação e confirmação de envio; uma apresentou cerca de 911 segundos. A média de envio de 50,1 segundos é elevada por esse caso isolado e não representa a resposta típica.
- Esses intervalos incluem a espera da fila, processamento, rede e diferenças entre relógios usados na gravação. Não são uma medição isolada da API nem uma garantia de tempo visto pelo cliente.
- Evolution dentro da VPS: consulta de conexão em 3 ms e configuração em 21 ms. CPU abaixo de 1% nos três containers no instante da consulta.
- Consulta de conexão pelo túnel público: 1.116 ms na primeira chamada, depois 97 e 95 ms. Não houve envio de mensagens nesse teste.
- Banco: conexão em 397 ms e três consultas simples em 52 ms cada, a partir deste ambiente.
- Webhook publicado com requisição vazia: 445, 405 e 231 ms. O cabeçalho da Vercel indicou execução em `iad1`; o banco configurado está em São Paulo.

Ajustes preparados para o próximo deploy:

1. `regions: ["gru1"]` em `vercel.json`, aproximando as funções do banco. A configuração vale para as funções do projeto, não apenas o webhook. Segue a [documentação oficial de regiões da Vercel](https://vercel.com/docs/functions/configuring-functions/region).
2. Exclusão exata de `/api/webhooks/whatsapp` do proxy Clerk, evitando processamento de login e CSP a cada mensagem. A rota mantém sua autenticação própria por segredo da instância. Testes verificam a exclusão com barra final e parâmetros, preservam o painel, as outras APIs e caminhos parecidos.
3. `linkPreview: false` no envio da Evolution, evitando buscar prévias de páginas quando a resposta contém links. O formato foi conferido no código da versão instalada na VPS. Não havia espera de digitação padrão nesse caminho; nenhuma economia foi atribuída à remoção de uma espera inexistente.

Os ajustes reduzem trabalho dispensável, mas a redução real de segundos precisa ser medida depois de publicar e executar uma conversa de teste autorizada. Não foi comprovada uma causa única para os 8–10 segundos históricos nem para o caso isolado de 15 minutos. O commit não publica automaticamente sem ser enviado ao repositório remoto e integrado ao fluxo de deploy.

Para desfazer somente os ajustes de desempenho, reverter a configuração de região, os matchers de `src/proxy.ts` e a opção `linkPreview` do cliente Evolution.
