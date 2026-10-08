# Agendamento com profissionais da equipe

O estabelecimento cadastra sua equipe em **Painel → Equipe**. Cada profissional pode atender todos os serviços ou apenas os selecionados, usar a grade do estabelecimento ou ter horários próprios e receber bloqueios individuais.

No site, o cliente escolhe os serviços, indica o profissional antes de consultar horários e revisa a escolha junto dos seus dados. No WhatsApp, escolhe serviços → profissional → data → horário → nome. **Sem preferência** consulta as vagas da equipe e atribui um profissional disponível ao criar a reserva. A escolha específica nunca é substituída automaticamente.

A reserva guarda o nome do profissional no momento do agendamento. Desativar alguém impede novas reservas, preservando o histórico e os atendimentos já marcados. Remarcações mantêm o profissional original. Reservas anteriores à equipe e bloqueios do estabelecimento continuam ocupando toda a agenda durante seus períodos.

## Estrutura da interface

```text
PaginaEquipe
  GerenciadorEquipe
    Lista de profissionais (nome, serviços, ativo/inativo)
    FormularioMembro (nome, serviços, grade compartilhada/própria)
    EditorGrade (profissional selecionado)
    EditorBloqueios (profissional selecionado)
PaginaPerfil
  FluxoReserva
    Serviços
    SeletorProfissional → Data e horários
    Resumo da escolha → Dados do cliente
AgendaProfissional / PainelReservaCliente
  Profissional responsável
```

Usar os componentes, cores e tipografia existentes. Os controles de escolha usam rádio com foco visível e se organizam em uma coluna em telas pequenas e duas em telas maiores. Formulários e consultas possuem estados de carregamento, erro, vazio e somente leitura.

## Revisão da proposta

| Risco | Correção |
|---|---|
| Excesso de cartões | Lista compacta da equipe e escolha agrupada em um fieldset |
| Profissionais fictícios | Exibir somente cadastros reais do estabelecimento |
| Nomes longos quebram o celular | Quebra de texto e largura flexível |
| Cores diferentes da identidade | Componentes e tokens já utilizados pelo produto |
| Escolha ambígua ou horários antigos | Nome no resumo e limpeza dos horários ao trocar de profissional |

## Publicação

Aplicar a migration `20261008120000_equipe_profissionais` com `npx prisma migrate deploy` antes de publicar a aplicação. Ela adiciona a equipe, os vínculos e a proteção contra sobreposição por profissional, preservando reservas existentes. Depois, regenerar o cliente Prisma e publicar site e webhook juntos. Não cadastrar membros em nome de clientes nem alterar seus dados automaticamente.

As verificações locais não comprovam aplicação da migration no banco de produção nem uma conversa real com a Evolution API.
