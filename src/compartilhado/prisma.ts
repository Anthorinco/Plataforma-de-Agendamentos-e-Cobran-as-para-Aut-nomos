import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/gerado/prisma/client";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { bancosConfigurados, variosBancos } from "@/compartilhado/config-bancos";
import { antesDeAlterarIndice, contextoBanco, registrarAlteracao } from "@/compartilhado/contexto-banco";

const globalPrisma = globalThis as typeof globalThis & {
  prismaAgendamentos?: PrismaClient;
};

const clientes = new Map<string, PrismaClient>();
const modelosIndexados = new Set(["PerfilProfissional", "Servico", "JanelaAtendimento", "Assinatura", "Avaliacao", "Reserva", "IntegracaoWhatsApp"]);

export function obterPrismaDoBanco(bancoId: string): PrismaClient {
  const connectionString = bancosConfigurados().find((banco) => banco.id === bancoId)?.url;

  if (!connectionString) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A conexão com o banco de dados não está configurada.",
    );
  }

  const chaveCliente = `${variosBancos() ? "multi" : "unico"}:${connectionString}`;
  const existente = clientes.get(chaveCliente);
  if (existente) return existente;
  if (!variosBancos() && globalPrisma.prismaAgendamentos) return globalPrisma.prismaAgendamentos;
  const base = new PrismaClient({
    adapter: new PrismaPg({ connectionString, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 15_000 }),
  });
  const prisma = variosBancos() ? base.$extends({
    query: { $allModels: { async $allOperations({model,operation,args,query}) {
      const indexar = modelosIndexados.has(model) && /^(create|update|upsert|delete)/.test(operation);
      if (indexar) antesDeAlterarIndice();
      const resultado = await query(args);
      if (indexar) registrarAlteracao(model,args,resultado);
      return resultado;
    } } },
  }) as unknown as PrismaClient : base;
  clientes.set(chaveCliente, prisma);

  if (process.env.NODE_ENV !== "production" && !variosBancos()) {
    globalPrisma.prismaAgendamentos = prisma;
  }

  return prisma;
}

export async function obterPrisma(rota?: {tipo: import("@/compartilhado/registro-bancos").TipoRota; valor:string}): Promise<PrismaClient> {
  const bancos=bancosConfigurados();
  if(bancos.length===1)return obterPrismaDoBanco(bancos[0].id);
  const ctx=contextoBanco();
  if(ctx&&!rota)return obterPrismaDoBanco(ctx.bancoId);
  const {garantirIndicesIniciais}=await import("@/compartilhado/indices-bancos");
  await garantirIndicesIniciais();
  const {localizar}=await import("@/compartilhado/registro-bancos");
  if(rota){
    const destino=localizar(rota.tipo,rota.valor);
    if(!destino)throw new ErroAplicacao("NAO_ENCONTRADO","O registro solicitado não foi encontrado.");
    if(ctx&&ctx.bancoId!==destino.bancoId)throw new Error("Roteamento inconsistente na operacao.");
    return obterPrismaDoBanco(destino.bancoId);
  }
  const {obterClerkUsuarioIdOpcional}=await import("@/compartilhado/autenticacao");
  const usuario=await obterClerkUsuarioIdOpcional();
  const local=usuario?localizar("usuario",usuario):null;
  return obterPrismaDoBanco(local?.bancoId??bancos[0].id);
}
