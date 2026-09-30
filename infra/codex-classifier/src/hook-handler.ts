#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { classificarModeloEEsforco } from "./adapter.js";
import type { ReasoningEffortLevel, CodexModelSlug, ModelAndEffortResult } from "./types.js";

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

function atualizarConfigToml(effort: ReasoningEffortLevel, model?: CodexModelSlug): void {
  const configPath = path.join(os.homedir(), ".codex", "config.toml");
  if (!fs.existsSync(configPath)) return;

  try {
    let conteudo = fs.readFileSync(configPath, "utf-8");

    // Atualizar model_reasoning_effort
    if (/^model_reasoning_effort\s*=\s*.*$/m.test(conteudo)) {
      conteudo = conteudo.replace(
        /^model_reasoning_effort\s*=\s*.*$/m,
        `model_reasoning_effort = "${effort}"`,
      );
    } else {
      conteudo = `model_reasoning_effort = "${effort}"\n` + conteudo;
    }

    // Atualizar model se fornecido
    if (model) {
      if (/^model\s*=\s*.*$/m.test(conteudo)) {
        conteudo = conteudo.replace(
          /^model\s*=\s*.*$/m,
          `model = "${model}"`,
        );
      } else {
        conteudo = `model = "${model}"\n` + conteudo;
      }
    }

    fs.writeFileSync(configPath, conteudo, "utf-8");
  } catch (err) {
    // Falha silenciosa para não travar o fluxo se o arquivo estiver bloqueado
    console.error("[Auto-Classifier] Erro ao sincronizar ~/.codex/config.toml:", err);
  }
}

async function main() {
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
    // 1. Suporte a override manual explícito (ex: /effort max, /model sol, --model astra)
    const effortMatch = prompt.match(/(?:^|\s)(?:--effort|\/effort|effort:)\s*(low|medium|high|xhigh|max)\b/i);
    const modelMatch = prompt.match(/(?:^|\s)(?:--model|\/model|model:)\s*(gpt-6(?:\.1)?-luna|gpt-6(?:\.1)?-sol|gpt-6(?:\.1)?-astra|6\.1|luna|sol|astra)\b/i);

    let res: ModelAndEffortResult;

    if (effortMatch || modelMatch) {
      const explicitEffort = (effortMatch ? effortMatch[1].toLowerCase() : "high") as ReasoningEffortLevel;
      let explicitModel: CodexModelSlug = "gpt-6.1-sol";
      if (modelMatch) {
        const rawModel = modelMatch[1].toLowerCase();
        if (rawModel.includes("astra")) explicitModel = "gpt-6-astra";
        else if (rawModel.includes("luna")) explicitModel = "gpt-6-luna";
        else explicitModel = "gpt-6.1-sol";
      }

      const scoreMap: Record<string, number> = { low: 1, medium: 2, high: 3, xhigh: 4, max: 5 };
      res = {
        effort: explicitEffort,
        model: explicitModel,
        score: scoreMap[explicitEffort] ?? 3,
        confidence: 1.0,
        rationale: `Definido manualmente pelo usuário via comando explícito no prompt.`,
        suggested_approach: `Executar turn forçando Modelo '${explicitModel}' e Effort '${explicitEffort.toUpperCase()}'.`,
        driver: "user-override",
      };
    } else {
      res = await classificarModeloEEsforco({ prompt });
    }

    // 2. Atualizar dinamicamente o config.toml do Codex
    atualizarConfigToml(res.effort, res.model);

    // 3. Feedback visual claro no stderr (exibido na interface do terminal/logs)
    console.error(
      `\x1b[36m🧠 [Codex Auto-Classifier]\x1b[0m Modelo: \x1b[1m\x1b[35m${res.model}\x1b[0m | Esforço: \x1b[1m\x1b[32m${res.effort.toUpperCase()}\x1b[0m (nota ${res.score}/5 | ${(res.confidence * 100).toFixed(0)}% conf) - ${res.rationale}`,
    );

    // 4. Montar contexto de injeção direta no modelo do Codex
    const additionalContext = [
      `[DIRETIVA DE MODELO E REASONING EFFORT AUTOMATIZADA]`,
      `• Modelo Recomendado: ${res.model}`,
      `• Nível de Esforço Recomendado: ${res.effort.toUpperCase()}`,
      `• Complexidade da Tarefa: ${res.score}/5`,
      `• Diagnóstico: ${res.rationale}`,
      `• Abordagem: ${res.suggested_approach}`,
      `REQUISITO VISUAL: Inicie sua resposta antes de tudo, na primeiríssima linha, com o prefixo sutil: Effort: [${res.effort}] | Model: [${res.model}] seguido de quebra de linha. Não adicione emojis ou texto antes desse prefixo.`,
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
    console.error("[Auto-Effort] Erro ao classificar esforço:", err);
    // Em caso de erro do classificador, não quebrar a experiência do usuário
    process.stdout.write(JSON.stringify({ continue: true }) + "\n");
  }
}

void main();
