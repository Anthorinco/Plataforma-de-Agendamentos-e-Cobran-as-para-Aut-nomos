# Documentação do AgendaJá

Os guias de manutenção e os caminhos de organização foram revisados em 06/10/2026. O código, o schema e as configurações versionadas devem ser conferidos quando houver mudanças; as especificações funcionais e de banco têm seu próprio contexto.

| Documento | Quando consultar |
| --- | --- |
| [Requisitos e Features](REQUISITOS-E-FEATURES.md) | Especificação funcional e não-funcional, regras de negócio e personas. |
| [Diagramas de Atividades](DIAGRAMAS-DE-ATIVIDADES.md) | Fluxos de ponta a ponta em diagramas visuais (agendamento, WhatsApp, checkout). |
| [Modelagem do Banco de Dados](MODELAGEM-BANCO-DE-DADOS.md) | Diagrama ERD, dicionário de tabelas/campos, enums, triggers e constraints SQL. |
| [Desenvolvimento](DESENVOLVIMENTO.md) | Primeiro acesso, ambiente e problemas locais comuns. |
| [Arquitetura](ARQUITETURA.md) | Mapa de módulos, regras e pontos de entrada. |
| [Contribuição](../CONTRIBUTING.md) | Convenções de implementação e revisão. |
| [Operação](OPERACAO.md) | Deploy, banco, webhooks, notificações e VPS. |
| [Neon e escala](NEON-E-ESCALA.md) | Economia do cron, cotas gratuitas e estudo de distribuição dos profissionais entre bancos. |
| [Organização](ORGANIZACAO.md) | Critérios da limpeza e destinos de arquivos. |
| [Imagens](IMAGENS.md) | Marca vetorial, ícones e consumidores das imagens preservadas. |
| [Scripts](../scripts/README.md) | Finalidade das ferramentas e limites de execução. |
| [Infraestrutura](../infra/README.md) | Serviços systemd e classificador auxiliar. |
| [Testes](../testes/README.md) | Organização das áreas e comandos para verificações dirigidas. |
| [Componentes base](../src/componentes/ui/README.md) | Biblioteca de UI existente. |

## Histórico

Os arquivos em `historico/` foram preservados como contexto. Datas, checklists, números de testes e afirmações de prontidão nesses arquivos representam avaliações antigas, que podem estar desatualizadas.

- [Backlog da IA](historico/O-QUE-A-IA-PODE-FAZER-AGORA.md).
- [Pendências humanas](historico/O-QUE-SO-O-HUMANO-PODE-FAZER.md).
- [Diagnóstico do SaaS](historico/O-QUE-FALTA-NO-SAAS.md).
- [Plano de métricas](historico/PLANO-CLARITY-GA4-2026-09-25.md).
- [Organização de 27/09/2026](historico/ORGANIZACAO-2026-09-27.md).

Novas instruções de manutenção devem entrar nos guias atuais. Planos com data e resultados pontuais ficam no histórico e devem indicar seu contexto.
