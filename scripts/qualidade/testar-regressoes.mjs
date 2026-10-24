import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const raiz = fileURLToPath(new URL("../../", import.meta.url));
const matriz = JSON.parse(readFileSync(resolve(raiz, "testes/regressoes/matriz.json"), "utf8"));
const ids = new Set();
const arquivos = new Set();
for (const caso of matriz.casos) {
  if (!caso.id || ids.has(caso.id) || !matriz.fontes[caso.fonte] || !caso.testes?.length) throw new Error(`Caso de regressão inválido: ${caso.id}`);
  ids.add(caso.id);
  for (const arquivo of caso.testes) {
    if (!arquivo.startsWith("testes/") || arquivo.includes("..") || !existsSync(resolve(raiz, arquivo))) throw new Error(`Teste ausente ou fora do escopo: ${arquivo}`);
    arquivos.add(arquivo);
  }
}
const unitarios = [...arquivos].filter((arquivo) => arquivo.startsWith("testes/unitarios/")).sort();
const operacionais = [...arquivos].filter((arquivo) => arquivo.endsWith(".test.mjs")).sort();
const navegadores = [...arquivos].filter((arquivo) => arquivo.endsWith(".spec.ts")).sort();
if (!unitarios.length || !operacionais.length || !navegadores.length) throw new Error("A matriz precisa das três camadas de regressão.");
mkdirSync(resolve(raiz, "test-results"), { recursive: true });
function executar(nome, args) {
  console.log(`\n${nome}`);
  const resultado = spawnSync(process.execPath, args, { cwd: raiz, stdio: "inherit", env: { ...process.env, AGENDAJA_VALIDAR_SHARDS: "false" } });
  if (resultado.error) throw resultado.error;
  if (resultado.status !== 0) process.exit(resultado.status || 1);
}
console.log(`${matriz.casos.length} grupos históricos; ${arquivos.size} arquivos de teste; sem banco/provedores reais.`);
executar("Regressões unitárias e contratos", ["node_modules/vitest/vitest.mjs", "run", ...unitarios, "--reporter=default", "--reporter=json", "--outputFile.json=test-results/regressoes-unitarios.json"]);
executar("Regressões de operação com comandos falsos", ["--test", ...operacionais]);
executar("Regressões dos componentes reais no Chromium", ["node_modules/@playwright/test/cli.js", "test", "--config", "testes/regressoes/playwright.config.ts", ...navegadores, "--max-failures=1"]);
