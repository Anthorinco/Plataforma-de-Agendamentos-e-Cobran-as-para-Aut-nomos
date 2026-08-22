# Checklist de produção

## Aplicação

- [x] Node.js 24 confirmado na instalação, nos testes e no build local.
- [x] `WHATSAPP_BOT_ENABLED=false` como valor padrão do projeto.
- [x] Scanner local sem segredo conhecido em arquivo versionável.
- [ ] Evolution API key, `CRON_SECRET` e demais valores expostos rotacionados nos fornecedores.
- [ ] Histórico Git remoto inspecionado e, se necessário, tratado após a rotação.
- [x] Cabeçalhos de segurança e CSP em modo de relatório presentes no build.
- [ ] Cabeçalhos e relatórios de CSP verificados no domínio de produção.
- [x] Logs operacionais estruturados sem telefone, e-mail, mensagem, QR Code, token ou payload.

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
- [x] Teste unitário de conversa pessoal ignorada aprovado.
- [ ] Teste real de conversa pessoal ignorada aprovado com um número de teste.

## Integrações externas

- [ ] Health check e `connectionState` consultados de dentro da VPS.
- [ ] QR Code, pausa, reconexão e desconexão validados contra a Evolution fixada por digest.
- [ ] Replay e evento fora de ordem validados com eventos Stripe assinados de teste.
- [ ] E-mail de lembrete confirmado no Resend para exatamente 24 horas antes.
- [ ] Atraso real do lembrete WhatsApp medido e aceito para o cron diário do piloto.

## Liberação

- [ ] Um número de teste durante 48 horas.
- [ ] Três profissionais no segundo estágio.
- [ ] CPU e memória abaixo de 70%, sem reinícios.
- [ ] Rollback do bot ensaiado.
