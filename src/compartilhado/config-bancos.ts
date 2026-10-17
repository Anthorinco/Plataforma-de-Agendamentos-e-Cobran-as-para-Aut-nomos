import { z } from "zod";

const esquemaBanco = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_-]{0,31}$/),
  url: z.string().refine((valor) => /^postgres(?:ql)?:\/\//.test(valor)),
});
export type BancoConfigurado = z.infer<typeof esquemaBanco>;

export function bancosConfigurados(): BancoConfigurado[] {
  if (!process.env.DATABASE_SHARDS_JSON) {
    return [{ id: "principal", url: process.env.DATABASE_URL ?? "" }];
  }
  let bancos: BancoConfigurado[];
  try { bancos = z.array(esquemaBanco).min(1).max(100).parse(JSON.parse(process.env.DATABASE_SHARDS_JSON)); }
  catch { throw new Error("A configuracao dos bancos e invalida."); }
  if (new Set(bancos.map((banco) => banco.id)).size !== bancos.length ||
      new Set(bancos.map((banco) => banco.url)).size !== bancos.length) {
    throw new Error("A configuracao de bancos contem destinos duplicados.");
  }
  if (bancos[0].url !== process.env.DATABASE_URL) throw new Error("O banco principal deve coincidir com DATABASE_URL.");
  if (bancos.length > 1 && !process.env.SHARD_REGISTRY_PATH) {
    throw new Error("O registro persistente de bancos nao foi configurado.");
  }
  return bancos;
}

export function variosBancos(): boolean {
  return bancosConfigurados().length > 1;
}
