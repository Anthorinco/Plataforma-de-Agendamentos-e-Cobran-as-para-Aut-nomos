# Checklist de produção

## Aplicação

- [ ] Node.js 24 confirmado no build e no runtime.
- [ ] `WHATSAPP_BOT_ENABLED=false` no primeiro deploy.
- [ ] Segredos rotacionados e ausentes do Git.
- [ ] Cabeçalhos de segurança e CSP em modo de relatório verificados.
- [ ] Logs sem telefone, e-mail, mensagem, QR Code, token ou payload.

## Banco

- [ ] Migrações aprovadas em banco vazio.
- [ ] Migrações aprovadas após as duas migrações antigas.
- [ ] `prisma migrate diff` sem diferença final.
- [ ] Backup criado e restauração testada.
- [ ] Testes de concorrência PostgreSQL aprovados.

## Evolution/VPS

- [ ] Chave global rotacionada.
- [ ] Imagem fixada por versão e digest.
- [ ] Porta acessível somente localmente.
- [ ] Named Tunnel e Cloudflare Access ativos.
- [ ] Manager, documentação e listagem pública desativados.
- [ ] CORS restrito e rotação de logs ativa.
- [ ] Persistência de mensagens, contatos, chats e histórico desativada.
- [ ] Teste de conversa pessoal ignorada aprovado.

## Liberação

- [ ] Um número de teste durante 48 horas.
- [ ] Três profissionais no segundo estágio.
- [ ] CPU e memória abaixo de 70%, sem reinícios.
- [ ] Rollback do bot ensaiado.
