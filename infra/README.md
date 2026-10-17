# Infraestrutura e ferramentas auxiliares

| Pasta | Responsabilidade |
| --- | --- |
| `agendaja-cron/` | Script, serviço e timer systemd alternativo para notificações a cada quinze minutos. Use somente um agendador por implantação. |
| `evolution-watchdog/` | Verificação periódica e reinício da Evolution API quando indisponível. |
| `codex-classifier/` | Ferramenta auxiliar de classificação de tarefas de agentes; não integra o runtime do SaaS. |

Consulte [Operação](../docs/OPERACAO.md) para caminhos esperados e critérios de verificação.

`codex-classifier/` foi mantido no caminho atual para preservar possíveis consumidores externos. Seus arquivos `dist/` são pontos de entrada declarados no próprio `package.json`; não os apague como se fossem cache do Next.js. Fonte e saída compilada devem permanecer coerentes caso essa ferramenta seja alterada.

A presença de arquivos systemd neste repositório não comprova sua instalação ou atividade em uma VPS.
