#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { classificarModeloEEsforco } from "./adapter.js";
import type { ReasoningEffortLevel, CodexModelSlug } from "./types.js";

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
  const configPath = path.join(process.env.CODEX_HOME ?? path.join(os.homedir(), ".codex"), "config.toml");
  if (!fs.existsSync(configPath)) return;

  try {
    const original = fs.readFileSync(configPath, "utf-8");
    // Só valores na raiz; uma expressão sobre o arquivo inteiro pode alterar um perfil.
    const firstTable = original.search(/^\s*\[/m);
    let conteudo = firstTable < 0 ? original : original.slice(0, firstTable);
    const tables = firstTable < 0 ? "" : original.slice(firstTable);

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

    const temporary = `${configPath}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(temporary, conteudo + tables, { mode: fs.statSync(configPath).mode & 0o777 });
      fs.renameSync(temporary, configPath);
    } finally {
      fs.rmSync(temporary, { force: true });
    }
  } catch (err) {
    // Falha silenciosa para não travar o fluxo se o arquivo estiver bloqueado
    console.error("[Auto-Classifier] Erro ao sincronizar ~/.codex/config.toml:", err);
  }
}

async function main() {
  // Um classificador iniciado por codex exec não pode invocar outro classificador.
  if (process.env.CLASSIFIER_ACTIVE === "1") {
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
    const res = await classificarModeloEEsforco({ prompt });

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
      `• Posição na Escala de Esforço: ${res.score}/5`,
      `• Diagnóstico: ${res.rationale}`,
      `• Abordagem: ${res.suggested_approach}`,
      `Esta é uma recomendação. Alterar config.toml não comprova troca do modelo no turno em execução; confirme no seletor do cliente.`,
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
    console.error("[Auto-Effort] Erro ao classificar esforço:", err instanceof Error ? err.message : "Erro desconhecido");
    // Em caso de erro do classificador, não quebrar a experiência do usuário
    process.stdout.write(JSON.stringify({ continue: true, hookSpecificOutput: {
      hookEventName: "UserPromptSubmit",
      additionalContext: "O classificador falhou e não aplicou seleção automática. Não apresente um fallback como classificação confirmada.",
    } }) + "\n");
  }
}

void main();
