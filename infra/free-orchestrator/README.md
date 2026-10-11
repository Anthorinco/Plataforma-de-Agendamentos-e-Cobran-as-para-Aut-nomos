# Free Claude Code no T3

Instância independente `fcc`, exibida como **Free Claude Code**. O cliente nativo
`/usr/bin/codex` continua sendo o harness. A inferência passa pelo FCC: NVIDIA NIM
como opção principal e OVHcloud como alternativa anônima escolhida manualmente.
O auditor GPT e a autenticação OpenAI ficam fora deste fluxo.

| Provedor | Coordenação complexa | Auditor e workers |
|---|---|---|
| NVIDIA NIM | Nemotron 3 Super 120B | Nemotron 3 Super 120B |
| OVHcloud sem login | Qwen3.5 397B A17B | Qwen3.8 27B |

Kimi K3 também está disponível por `/model kimi`. Na validação NVIDIA devolveu
saída vazia em algumas tarefas; por isso o padrão operacional é Nemotron, inclusive
para trabalho complexo. O gateway transforma geração sem texto ou ferramenta em
falha explícita. Nenhum resultado vazio equivale a tarefa concluída.

Até dois workers simultâneos retornam propostas em sandbox read-only. O coordenador
revisa e integra antes do aceite. Não há fallback automático entre modelos ou
provedores. Selecionar um Qwen mantém coordenador e auditor na OVH; selecionar um
modelo NVIDIA mantém o fluxo na NVIDIA.

Prompt Master 1.8 adaptado prepara `executionBrief` junto da auditoria em uma
chamada. O prompt original permanece intacto e prevalece sobre o resumo. A mesma
preparação está instalada no orquestrador GPT, com seu auditor original.

Controles no início do prompt:

- `/model kimi`, `/model nemotron`, `/model qwen3.5`, `/model qwen3.8` fixam o modelo.
- `/effort low|medium|high|xhigh|max` fixa o esforço solicitado ao provedor.
- `MODO NORMAL` é suportado. Os modelos FCC não anunciam tier fast.

Esforços, qualidade e custo não são equivalências medidas com GPT. A oferta NVIDIA
é de desenvolvimento/testes; quotas dependem do modelo e da conta. A OVH documenta
2 requisições/minuto/IP/modelo. O gateway espaça pedidos OVH em 31 segundos e
pedidos NVIDIA em 1,6 segundo, sem prometer a quota disponível. Cada rodada de
ferramentas consome uma nova requisição. Erros são reportados sem repetir a tarefa
ou mudar para um provedor pago.

## Instalação e operação

FCC está no venv `~/.local/share/t3-free-orchestrator/fcc-venv`, pinado ao commit
`08185c78d2c8fabd87e489bbc471ca296d55e7c2`. O componente externo é AGPL-3.0-only;
seu código não foi copiado para este repositório. Prompt Master é MIT, pinado em
`2bd92518e26bf659e21e3d9ab90573fcf3ddeccb`, com licença e fonte original em
`../codex-orchestrator/skills/prompt-master`.

`node install.mjs` instala versões, serviços, catálogo e a opção no T3. Requer FCC
previamente instalado nesse venv, Python 3.14.7, Node com `node:sqlite`, cliente
nativo Codex e systemd do usuário. A chave NVIDIA fica apenas no armazenamento
privado FCC, `~/.fcc/.env` com permissão `0600`, configurável na interface FCC.

Serviços `t3-fcc.service` em `127.0.0.1:8082` e `t3-free-gateway.service` em
`127.0.0.1:8093` iniciam na sessão do usuário. A interface administrativa está em
http://127.0.0.1:8082/admin. O wrapper é
`~/.local/share/t3-free-orchestrator/codex-wrapper`, com home `codex-home` isolado.

Abra uma nova conversa no T3 e selecione **Free Claude Code**, depois o modelo.
O registro preserva as instâncias existentes e a seleção principal Codex econômica.
Títulos, nomes de branches e textos auxiliares do T3 usam a seleção global de
texto, também configurada para FCC/Nemotron, para não chamar outro provedor em
segundo plano. Essa seleção auxiliar vale para todas as conversas do T3.

`register-t3.mjs` preserva o mapa de instâncias, cria backup e aborta se detectar
edição concorrente. O watcher das settings faz a reconciliação sem alterar o banco
de threads ou exigir rebuild do T3. A instalação não transfere conversas existentes.

## Continuidade e reversão

Sessões do coordenador ficam no home Codex isolado. Decisões, contratos, propostas,
aceites e interrupções ficam em `~/.local/state/t3-free-orchestrator`. Uma falha
preserva o histórico disponível, mas não garante recuperar o raciocínio interno
ou cada passo intermediário. Workers são efêmeros; `retry_task` exige abordagem
revisada e não reenvia automaticamente tarefas interrompidas.

Backups das settings ficam em
`~/.local/state/t3-free-orchestrator/install-backups`. Para reverter, restaure a
entrada `fcc` e as seleções auxiliares a partir do backup, preservando alterações
posteriores. Serviços podem ser parados com
`systemctl --user disable --now t3-free-gateway t3-fcc`. O orquestrador econômico
mantém seu wrapper, home, auditor e estado próprios.

Fontes:
[NVIDIA: acesso para desenvolvimento](https://docs.api.nvidia.com/nim/docs/run-anywhere),
[NVIDIA: quotas variáveis](https://forums.developer.nvidia.com/t/nvidia-nim-faq/300317),
[OVH: limites e recursos](https://docs.ovhcloud.com/en/guides/public-cloud/ai-machine-learning/ai-endpoints-capabilities).
