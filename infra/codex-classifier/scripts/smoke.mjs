// Verificação básica de contrato/transporte. Não mede qualidade de um modelo real.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { classificarModeloEEsforco, classificarEsforcoRaciocinio } from "../dist/adapter.js";
import { extractOverrides, validateRoutingResult } from "../dist/policy.js";

const directory = await mkdtemp(path.join(tmpdir(), "classifier-smoke-"));
const binary = path.join(directory, "codex-fixture.mjs");
const calls = path.join(directory, "calls.jsonl");
const previous = { binary: process.env.CLASSIFIER_CODEX_BIN, calls: process.env.CLASSIFIER_SMOKE_CALLS,
  mode: process.env.CLASSIFIER_SMOKE_MODE, model: process.env.CLASSIFIER_MODEL, effort: process.env.CLASSIFIER_REASONING_EFFORT, codexHome: process.env.CODEX_HOME };
try {
  await writeFile(binary, `#!${process.execPath}
import { appendFileSync, writeFileSync } from "node:fs";
let input = "";
for await (const chunk of process.stdin) input += chunk;
const args = process.argv.slice(2);
appendFileSync(process.env.CLASSIFIER_SMOKE_CALLS, JSON.stringify({ args, input }) + "\\n");
const value = { ...JSON.parse(input).proposal, confidence: 0.82,
  rationale: "Alteração delimitada com regras condicionais.", suggested_approach: "Revisar a regra e implementar." };
if (process.env.CLASSIFIER_SMOKE_MODE === "invalid") value.model = "gpt-6-sol";
if (process.env.CLASSIFIER_SMOKE_MODE === "unavailable") {
  writeFileSync(1, JSON.stringify({ type: "error", message: "model_not_found" }) + "\\n"); process.exit(1);
}
writeFileSync(args[args.indexOf("--output-last-message") + 1], JSON.stringify(value));
`, { mode: 0o700 });
  process.env.CLASSIFIER_CODEX_BIN = binary;
  process.env.CLASSIFIER_MODEL = "gpt-6-luna";
  process.env.CLASSIFIER_REASONING_EFFORT = "high";
  process.env.CLASSIFIER_SMOKE_CALLS = calls;
  process.env.CODEX_HOME = directory;

  assert.equal((await classificarModeloEEsforco({ prompt: "Olá!" })).effort, "low");
  const explicit = await classificarModeloEEsforco({ prompt: "/model sol /effort low ajuste este texto" });
  assert.equal(explicit.model, "gpt-6.1-sol");
  assert.equal(explicit.effort, "low");
  assert.equal(explicit.mode, "normal");
  const sessionId = "smoke-conversation";
  for (const [prompt, mode] of [["Olá!", "normal"], ["MODO FAST", "fast"], ["Olá!", "fast"],
    ["MODO NORMAL", "normal"], ["Olá!", "normal"], ["MODO FAST", "fast"], ["Olá!", "fast"]]) {
    assert.equal((await classificarModeloEEsforco({ prompt, sessionId })).mode, mode);
  }
  assert.equal((await classificarModeloEEsforco({ prompt: "Olá!", sessionId: "other-conversation" })).mode, "normal");
  assert.equal((await classificarModeloEEsforco({ prompt: "MODO FAST: /model sol /effort high Ajuste." })).mode, "fast");
  assert.equal((await classificarModeloEEsforco({ prompt: "Olá!" })).mode, "normal");
  for (const prompt of ['Explique MODO FAST', '"MODO FAST"', 'Não ative MODO FAST', 'MODO FAST só se eu pedir']) {
    assert.equal(extractOverrides(prompt).mode, undefined);
  }
  assert.equal((await classificarModeloEEsforco({ prompt: "/model sol /effort high Explique MODO FAST",
    contextoAdicional: "MODO FAST" })).mode, "normal");

  // Processos independentes do hook devem preservar o modo e as seções TOML.
  const config = path.join(directory, "config.toml");
  const profile = '[profiles.example]\nservice_tier = "fast"\n';
  await writeFile(config, 'service_tier = "fast"\n' + profile);
  for (const [prompt, mode] of [["Olá!", "normal"], ["MODO FAST", "fast"], ["Olá!", "fast"], ["MODO NORMAL", "normal"]]) {
    const hook = await new Promise((resolve, reject) => {
      const child = execFile("node", [fileURLToPath(new URL("../dist/hook-handler.js", import.meta.url))],
        { env: process.env }, (error, stdout, stderr) => error ? reject(error) : resolve({ stdout, stderr }));
      child.stdin.end(JSON.stringify({ prompt, session_id: "hook-conversation" }) + "\n");
    });
    assert.ok(hook.stdout.trim(), `Hook sem resposta: ${hook.stderr}`);
    assert.ok(JSON.parse(hook.stdout).hookSpecificOutput.additionalContext.includes(`| Mode: [${mode}]`));
    const contents = await readFile(config, "utf8");
    assert.equal(contents, 'service_tier = "fast"\n' + profile, "Hook must not change global defaults");
  }
  await assert.rejects(classificarModeloEEsforco({ prompt: "/model gpt-6-sol ajuste" }), /não permitido/);
  assert.equal(extractOverrides('Explique o exemplo "/model astra /effort max"').model, undefined);

  await writeFile(calls, "");
  const input = { prompt: "Ajuste validação de formulário com regras condicionais.", contextoAdicional: "Somente um componente." };
  const [first, second] = await Promise.all([classificarModeloEEsforco(input), classificarEsforcoRaciocinio(input)]);
  assert.deepEqual(first, second);
  assert.equal(first.effort, "high"); // Não promover high automaticamente para xhigh.
  await classificarModeloEEsforco(input);
  let recorded = (await readFile(calls, "utf8")).trim().split("\n").map(JSON.parse);
  assert.equal(recorded.length, 1); // Coalescer chamadas e reaproveitar cache.
  assert.equal(recorded[0].args[recorded[0].args.indexOf("--model") + 1], "gpt-6.1-sol");
  assert.ok(recorded[0].args.includes('model_reasoning_effort="low"'));
  assert.deepEqual(first.audit, { model: "gpt-6.1-sol", effort: "low", adjusted: false });
  assert.equal(first.orchestration, "economic");
  assert.ok(recorded[0].args.includes("--ignore-user-config"));
  assert.ok(recorded[0].args.includes('service_tier="default"'));
  assert.equal(first.mode, "normal");

  const partial = await classificarModeloEEsforco({ prompt: "/effort max Implemente cobrança com eventos concorrentes." });
  assert.equal(partial.model, "gpt-6.1-sol");
  assert.equal(partial.effort, "max");
  assert.equal(partial.score, 5);

  process.env.CLASSIFIER_SMOKE_MODE = "invalid";
  await assert.rejects(classificarModeloEEsforco({ prompt: "Saída inválida do motor." }), /Saída inválida/);
  process.env.CLASSIFIER_SMOKE_MODE = "unavailable";
  await assert.rejects(classificarModeloEEsforco({ prompt: "Modelo indisponível." }), /nenhum outro modelo/);
  await assert.rejects(classificarModeloEEsforco({ prompt: "  " }), /não vazio/);
  assert.throws(() => validateRoutingResult({ ...first, confidence: NaN }, "fixture"), /Saída inválida/);
  recorded = (await readFile(calls, "utf8")).trim().split("\n");
  assert.equal(recorded.length, 4); // Falhas não provocam tentativas em modelos alternativos.
  console.log("Smoke OK: modos explícitos, persistência e isolamento por conversa, hook sem alterar config, auditor fixo Sol 6.1/low, overrides, cache e falhas sem fallback.");
} finally {
  for (const [key, value] of Object.entries({ CLASSIFIER_CODEX_BIN: previous.binary,
    CLASSIFIER_SMOKE_CALLS: previous.calls, CLASSIFIER_SMOKE_MODE: previous.mode, CLASSIFIER_MODEL: previous.model, CLASSIFIER_REASONING_EFFORT: previous.effort, CODEX_HOME: previous.codexHome })) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  await rm(directory, { recursive: true, force: true });
}
