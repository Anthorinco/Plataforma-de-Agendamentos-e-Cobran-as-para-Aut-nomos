import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, cpSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { analisarTexto } from "../../scripts/qualidade/verificar-segredos.mjs";

const raiz = fileURLToPath(new URL("../../", import.meta.url));
test("scanner reconhece famílias históricas de segredos sem devolver o valor", () => {
  const amostras = [
    "sk_" + "live_" + "A".repeat(25), "APP_" + "USR-" + "A".repeat(35),
    "re_" + "A".repeat(25), "eyJhIjoi" + "A".repeat(45),
    "postgresql://" + "cliente:senha-sintetica@db.invalid/banco",
  ];
  for (const amostra of amostras) {
    const achados = analisarTexto(amostra);
    assert.ok(achados.length > 0);
    assert.ok(!JSON.stringify(achados).includes(amostra));
  }
  for (const placeholder of ["MERCADOPAGO_ACCESS_TOKEN=<preencher>", "EVOLUTION_API_KEY=${EVOLUTION_API_KEY}", "DATABASE_CONNECTION_URI=postgresql://usuario:senha@localhost/banco"]) assert.deepEqual(analisarTexto(placeholder), []);
});

test("lock não reintroduz versões de brace-expansion corrigidas no histórico", () => {
  const lock = JSON.parse(readFileSync(join(raiz, "package-lock.json"), "utf8"));
  const entradas = Object.entries(lock.packages).filter(([caminho]) => caminho.endsWith("node_modules/brace-expansion"));
  assert.ok(entradas.length > 0);
  for (const [caminho, pacote] of entradas) {
    const [major, minor, patch] = pacote.version.split(".").map(Number);
    assert.ok(major > 5 || (major === 1 && (minor > 1 || (minor === 1 && patch >= 21))) || (major === 5 && (minor > 0 || patch >= 12)), `${caminho}: revisar versão ${pacote.version} contra as correções históricas`);
  }
});

test("restauração exige segredos externos protegidos e host verificado; SSH/SCP são simulados", () => {
  const pasta = mkdtempSync(join(tmpdir(), "regressao-AgendaJÁ-"));
  try {
    const script = join(pasta, "scripts/operacao/restaurar-vps-evolution.sh");
    mkdirSync(dirname(script), { recursive: true });
    copyFileSync(join(raiz, "scripts/operacao/restaurar-vps-evolution.sh"), script);
    const bin = join(pasta, "bin"); mkdirSync(bin);
    const log = join(pasta, "chamadas.jsonl");
    for (const comando of ["ssh", "scp"]) {
      const stub = join(bin, comando);
      writeFileSync(stub, `#!${process.execPath}\nimport {appendFileSync} from 'node:fs'; appendFileSync(process.env.REG_LOG, JSON.stringify(process.argv.slice(2))+'\\n'); process.stdin.resume();\n`);
      chmodSync(stub, 0o700);
    }
    const segredos = join(pasta, "segredos.env"); const hosts = join(pasta, "known_hosts");
    // Nenhuma variável privada do ambiente hospedeiro é herdada.
    const env = { PATH: `${bin}:/usr/bin:/bin`, REG_LOG: log, EVOLUTION_RESTORE_SECRETS_FILE: segredos, EVOLUTION_RESTORE_KNOWN_HOSTS: hosts };
    const executar = () => spawnSync("bash", [script, "nobody@invalid", join(pasta, "chave-falsa")], { env, encoding: "utf8", timeout: 5000 });
    assert.notEqual(executar().status, 0);
    writeFileSync(hosts, "invalid chave-sintetica\n");
    writeFileSync(segredos, ["EVOLUTION_POSTGRES_PASSWORD=sintetico", "EVOLUTION_API_KEY=sintetico", "CLOUDFLARED_TUNNEL_TOKEN=sintetico", "EVOLUTION_SERVER_URL=https://invalid"].join("\n"));
    chmodSync(segredos, 0o644);
    assert.match(executar().stderr, /permissão 600/);
    chmodSync(segredos, 0o600);
    const backups = join(pasta, ".keys/backups"); mkdirSync(backups, { recursive: true });
    writeFileSync(join(backups, "evolution_backup_teste.sql.gz"), "sintetico");
    writeFileSync(join(backups, "evolution_instances_backup_teste.tar.gz"), "sintetico");
    const resultado = executar();
    assert.equal(resultado.status, 0, resultado.stderr);
    const chamadas = readFileSync(log, "utf8").trim().split("\n").map(JSON.parse);
    assert.equal(chamadas.length, 3);
    for (const args of chamadas) {
      assert.ok(args.includes("StrictHostKeyChecking=yes"));
      assert.ok(args.includes(`UserKnownHostsFile=${hosts}`));
      assert.ok(!args.includes("StrictHostKeyChecking=no"));
    }
  } finally { rmSync(pasta, { recursive: true, force: true }); }
});

test("classificador: erro JSON stdout e caminho AgendaJÁ cobertos pelo smoke local com CLI falsa", () => {
  const temporaria = mkdtempSync(join(tmpdir(), "regressao-classificador-"));
  try {
    // Garante o caminho acentuado também em um checkout CI com nome ASCII.
    const destino = join(temporaria, "AgendaJÁ");
    mkdirSync(join(destino, "scripts"), { recursive: true });
    writeFileSync(join(destino, "package.json"), '{"type":"module"}');
    cpSync(join(raiz, "infra/codex-classifier/dist"), join(destino, "dist"), { recursive: true });
    copyFileSync(join(raiz, "infra/codex-classifier/scripts/smoke.mjs"), join(destino, "scripts/smoke.mjs"));
    // Isola os indicadores do harness. Nenhum modelo real é chamado: a CLI é falsa.
    const saida = execFileSync(process.execPath, [join(destino, "scripts/smoke.mjs")], { cwd: destino, env: { PATH: process.env.PATH }, encoding: "utf8", timeout: 15_000 });
    assert.match(saida, /Smoke OK/);
  } finally { rmSync(temporaria, { recursive: true, force: true }); }
});
