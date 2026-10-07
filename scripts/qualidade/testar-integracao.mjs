import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const raiz = process.cwd();
const compose = ["compose", "-f", "docker-compose.test.yml", "-p", "agendaja-backend-test"];
const bancosPermitidos = new Set([
  "agendaja_vazio",
  "agendaja_anterior",
  "agendaja_integracao",
  "agendaja_restaurado",
]);

function executar(comando, argumentos, opcoes = {}) {
  const resultado = spawnSync(comando, argumentos, {
    cwd: raiz,
    encoding: "utf8",
    stdio: opcoes.capturar
      ? "pipe"
      : opcoes.input !== undefined
        ? ["pipe", "inherit", "inherit"]
        : "inherit",
    env: { ...process.env, ...opcoes.env },
    input: opcoes.input,
    maxBuffer: 20 * 1_024 * 1_024,
  });
  if (resultado.error) {
    if (resultado.error.code === "ENOENT") {
      throw new Error(
        `O comando "${comando}" não foi encontrado. Instale-o antes de executar os testes de integração.`,
      );
    }
    throw resultado.error;
  }
  if (resultado.status !== 0) {
    if (opcoes.capturar && resultado.stderr) process.stderr.write(resultado.stderr);
    throw new Error(`${comando} terminou com código ${resultado.status}.`);
  }
  return resultado.stdout ?? "";
}

function docker(argumentos, opcoes) {
  return executar("docker", [...compose, ...argumentos], opcoes);
}

function urlBanco(nome) {
  if (!bancosPermitidos.has(nome)) throw new Error("Nome de banco de teste inválido.");
  return `postgresql://agendaja:agendaja@127.0.0.1:55432/${nome}?schema=public`;
}

function recriarBanco(nome) {
  if (!bancosPermitidos.has(nome)) throw new Error("Nome de banco de teste inválido.");
  docker([
    "exec",
    "-T",
    "postgres",
    "psql",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    "agendaja",
    "-d",
    "postgres",
    "-c",
    `DROP DATABASE IF EXISTS \"${nome}\" WITH (FORCE);`,
  ]);
  docker([
    "exec",
    "-T",
    "postgres",
    "psql",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    "agendaja",
    "-d",
    "postgres",
    "-c",
    `CREATE DATABASE \"${nome}\";`,
  ]);
}

function ambienteBanco(nome) {
  const url = urlBanco(nome);
  return { DATABASE_URL: url, DIRECT_URL: url };
}

function migrar(nome, config = "prisma.config.ts") {
  executar("npx", ["prisma", "migrate", "deploy", "--config", config], {
    env: ambienteBanco(nome),
  });
}

function compararComSchema(nome) {
  executar(
    "npx",
    [
      "prisma",
      "migrate",
      "diff",
      "--from-config-datasource",
      "--to-schema",
      "prisma/schema.prisma",
      "--exit-code",
    ],
    { env: ambienteBanco(nome) },
  );
}

if (Number(process.versions.node.split(".")[0]) !== 24) {
  throw new Error(`Os testes de integração exigem Node.js 24.x (versão atual: ${process.version}). Execute \`nvm use\`.`);
}

let pastaTemporaria;
try {
  executar("docker", ["--version"]);
  docker(["up", "-d", "--wait"]);

  recriarBanco("agendaja_vazio");
  migrar("agendaja_vazio");
  compararComSchema("agendaja_vazio");

  recriarBanco("agendaja_anterior");
  pastaTemporaria = mkdtempSync(join(tmpdir(), "agendaja-migracoes-"));
  const migracoesTemporarias = join(pastaTemporaria, "migrations");
  mkdirSync(migracoesTemporarias);
  cpSync(
    resolve(raiz, "prisma/migrations/migration_lock.toml"),
    join(migracoesTemporarias, "migration_lock.toml"),
  );
  cpSync(
    resolve(raiz, "prisma/migrations/20260812204500_base_oferta_profissional"),
    join(migracoesTemporarias, "20260812204500_base_oferta_profissional"),
    { recursive: true },
  );
  cpSync(
    resolve(raiz, "prisma/migrations/20260813224500_modelo_completo_e_server_actions"),
    join(migracoesTemporarias, "20260813224500_modelo_completo_e_server_actions"),
    { recursive: true },
  );
  const configTemporaria = join(pastaTemporaria, "prisma.config.mjs");
  writeFileSync(
    configTemporaria,
    `export default ${JSON.stringify({
      schema: resolve(raiz, "prisma/schema.prisma"),
      migrations: { path: migracoesTemporarias },
      datasource: { url: urlBanco("agendaja_anterior") },
    })};\n`,
  );
  migrar("agendaja_anterior", configTemporaria);
  migrar("agendaja_anterior");
  compararComSchema("agendaja_anterior");

  const backup = docker(
    ["exec", "-T", "postgres", "pg_dump", "-U", "agendaja", "agendaja_anterior"],
    { capturar: true },
  );
  recriarBanco("agendaja_restaurado");
  docker(
    ["exec", "-T", "postgres", "psql", "-v", "ON_ERROR_STOP=1", "-U", "agendaja", "-d", "agendaja_restaurado"],
    { input: backup },
  );
  compararComSchema("agendaja_restaurado");

  recriarBanco("agendaja_integracao");
  migrar("agendaja_integracao");
  executar(
    "npx",
    ["vitest", "run", "--config", "vitest.integracao.config.ts"],
    { env: ambienteBanco("agendaja_integracao") },
  );
} finally {
  if (pastaTemporaria) rmSync(pastaTemporaria, { recursive: true, force: true });
  if (process.env.MANTER_POSTGRES_TESTE !== "true") {
    try {
      docker(["down", "--volumes"]);
    } catch {
      // O erro principal, quando existir, deve permanecer visível.
    }
  }
}
