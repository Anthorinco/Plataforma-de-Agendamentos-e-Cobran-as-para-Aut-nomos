---
name: prompt-master
description: Prepare or improve prompts for the Codex and Free Claude Code orchestrators while preserving the original task, explicit controls, scope, permissions and requested output. The runtime applies this preparation automatically before a new task; use the skill directly when the user asks to improve a prompt.
license: MIT
metadata:
  upstream: https://github.com/nidhinjs/prompt-master
  upstream-commit: 2bd92518e26bf659e21e3d9ab90573fcf3ddeccb
  upstream-version: 1.8.0
---

Extract the requested action, target tool, supplied input, known context, output format, constraints, audience when relevant, and verifiable completion criteria. Improve clarity and order with only the information supplied. Preserve negations and the user's authorization boundaries. State an indispensable missing detail instead of inventing it.

For runtime preparation, the target is already Codex or FCC. Return a short `executionBrief` in the auditor's existing JSON response. The original user input stays unchanged; the brief is subordinate context. Do not add another model call. Greetings and mode-only commands need no brief. Never rewrite `/model`, `/effort`, `MODO FAST` or `MODO NORMAL`, or use rewritten text to choose the model, effort or tier.

Do not invent features, files, paths, metrics, deadlines, output counts, approval requirements or previous decisions. Preserve complete multi-part requests. Do not introduce simulated experts, private reasoning requests or a fixed output length. Keep preparation proportional to the task. Apply only the relevant template from `references/upstream/templates.md` when the user directly requests a standalone prompt.

The runtime's actual tools, selected model and current instructions take precedence over upstream model names or assumptions. Do not change providers or permissions. In the FCC runtime all inference, including preparation, must use FCC; never invoke the GPT classifier or economic MCP.

Original skill: `references/upstream-skill.md`. Its prompting techniques and intent dimensions inform this adaptation; its copyable-block output format and mandatory target-confirmation step apply only to standalone prompt-writing requests where relevant, not to automatic preparation. Attribution and MIT terms are in `LICENSE`.
