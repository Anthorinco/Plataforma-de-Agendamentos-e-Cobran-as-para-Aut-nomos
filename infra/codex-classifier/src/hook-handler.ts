#!/usr/bin/env node
import { classificarModeloEEsforco } from "./adapter.js";
import { extractOverrides } from "./policy.js";
import { resolveMode } from "./mode.js";

type HookInput = {
  cwd?: string;
  hook_event_name?: string;
  model?: string;
  permission_mode?: string;
  prompt?: string;
  session_id?: string;
  transcript_path?: string | null;
  turn_id?: string;
};

type HookOutput = {
  continue: boolean;
  hookSpecificOutput?: {
    hookEventName: "UserPromptSubmit";
    additionalContext?: string;
  };
  reason?: string;
  stopReason?: string;
};

async function main() {
  // Um classificador iniciado por codex exec não pode invocar outro classificador.
  if (process.env.CLASSIFIER_ACTIVE === "1" || process.env.T3_ECONOMIC_ROUTING_ACTIVE === "1") {
    process.stdout.write(JSON.stringify({ continue: true }) + "\n");
    return;
  }
  let rawInput = "";

  process.stdin.setEncoding("utf-8");
  for await (const chunk of process.stdin) {
    rawInput += chunk;
  }

  let hookInput: HookInput = {};
  try {
    if (rawInput.trim()) {
      hookInput = JSON.parse(rawInput) as HookInput;
    }
  } catch {
    // Se falhar o parse do input, permitir continuação normal
    process.stdout.write(JSON.stringify({ continue: true }) + "\n");
    return;
  }

  const prompt = (hookInput.prompt ?? "").trim();
  if (!prompt) {
    process.stdout.write(JSON.stringify({ continue: true }) + "\n");
    return;
  }

  try {
    // Aplicar o pedido de modo mesmo se a análise de modelo/effort falhar depois.
    resolveMode(hookInput.session_id, extractOverrides(prompt).mode);
    const res = await classificarModeloEEsforco({ prompt, sessionId: hookInput.session_id });

    // 3. Feedback visual claro no stderr (exibido na interface do terminal/logs)
    console.error(
      `\x1b[36m🧠 [Codex Auto-Classifier]\x1b[0m Modelo: \x1b[1m\x1b[35m${res.model}\x1b[0m | Esforço: \x1b[1m\x1b[32m${res.effort.toUpperCase()}\x1b[0m | Modo: ${res.mode} (nota ${res.score}/5 | ${(res.confidence * 100).toFixed(0)}% conf) - ${res.rationale}`,
    );

    // 4. Montar contexto de injeção direta no modelo do Codex
    const additionalContext = [
      `[DIRETIVA DE MODELO E REASONING EFFORT AUTOMATIZADA]`,
      `• Modelo Recomendado: ${res.model}`,
      `• Nível de Esforço Recomendado: ${res.effort.toUpperCase()}`,
      `• Modo solicitado para esta conversa: ${res.mode}`,
      `• Posição na Escala de Esforço: ${res.score}/5`,
      `• Diagnóstico: ${res.rationale}`,
      `• Abordagem: ${res.suggested_approach}`,
      `O modo padrão é normal. Apenas o comando explícito MODO FAST ativa fast; ele permanece nesta conversa até MODO NORMAL. Menções, exemplos e contexto adicional não ativam fast.`,
      `Esta é uma recomendação auditada por Sol 6.1/low. O hook não altera config.toml nem o turno em execução; o T3 aplica a seleção pelo App Server.`,
      `REQUISITO VISUAL: Inicie TODAS as respostas, incluindo atualizações, na primeiríssima linha com: Effort: [${res.effort}] | Model: [${res.model}] | Mode: [${res.mode}] seguido de uma linha em branco. Não adicione emojis ou texto antes desse prefixo.`,
    ].join("\n");

    const hookOutput: HookOutput = {
      continue: true,
      hookSpecificOutput: {
        hookEventName: "UserPromptSubmit",
        additionalContext,
      },
    };

    process.stdout.write(JSON.stringify(hookOutput) + "\n");
  } catch (err) {
    console.error("[Auto-Effort] Erro ao classificar esforço:", err instanceof Error ? err.message : "Erro desconhecido");
    // Em caso de erro do classificador, não quebrar a experiência do usuário
    process.stdout.write(JSON.stringify({ continue: true, hookSpecificOutput: {
      hookEventName: "UserPromptSubmit",
      additionalContext: "O classificador falhou e não aplicou seleção automática. Não apresente um fallback como classificação confirmada.",
    } }) + "\n");
  }
}

void main();
