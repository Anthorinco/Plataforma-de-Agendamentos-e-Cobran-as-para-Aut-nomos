import "dotenv/config";
import { spawnSync } from "node:child_process";

let bancos;
try {
  const runtime = process.env.DATABASE_SHARDS_JSON
    ? JSON.parse(process.env.DATABASE_SHARDS_JSON)
    : [{ id: "principal", url: process.env.DATABASE_URL }];
  bancos = process.env.DIRECT_DATABASE_SHARDS_JSON
    ? JSON.parse(process.env.DIRECT_DATABASE_SHARDS_JSON)
    : [{ id: "principal", url: process.env.DIRECT_URL }];
  if (!Array.isArray(bancos) || bancos.length !== runtime.length || !bancos.length) throw new Error();
  for (const banco of bancos) {
    const correspondente = runtime.find(item => item.id === banco.id);
    if (!correspondente || !/^[a-z][a-z0-9_-]{0,31}$/.test(banco.id)) throw new Error();
    const direta = new URL(banco.url);
    const agrupada = new URL(correspondente.url);
    if (!/^postgres(?:ql)?:$/.test(direta.protocol) || direta.hostname.includes("-pooler.") ||
        direta.hostname !== agrupada.hostname.replace("-pooler.", ".") || direta.pathname !== agrupada.pathname) throw new Error();
  }
  if (new Set(bancos.map(item => item.id)).size !== bancos.length) throw new Error();
} catch {
  throw new Error("Configure as conexoes diretas dos mesmos bancos de DATABASE_SHARDS_JSON antes de migrar.");
}

for (const banco of bancos) {
  console.log(`Aplicando migracoes versionadas no banco ${banco.id}.`);
  const resultado = spawnSync("./node_modules/.bin/prisma", ["migrate", "deploy"], {
    env: { ...process.env, DIRECT_URL: banco.url }, stdio: "inherit",
  });
  if (resultado.status !== 0) {
    console.error(`Migracao interrompida no banco ${banco.id}; revise o resultado antes de publicar.`);
    process.exit(resultado.status ?? 1);
  }
}
