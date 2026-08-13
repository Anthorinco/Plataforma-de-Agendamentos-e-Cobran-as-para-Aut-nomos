import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/gerado/prisma/client";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

const globalPrisma = globalThis as typeof globalThis & {
  prismaAgendamentos?: PrismaClient;
};

let instanciaPrisma: PrismaClient | undefined;

export function obterPrisma(): PrismaClient {
  if (instanciaPrisma ?? globalPrisma.prismaAgendamentos) {
    return (instanciaPrisma ?? globalPrisma.prismaAgendamentos)!;
  }

  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A conexão com o banco de dados não está configurada.",
    );
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
  instanciaPrisma = prisma;

  if (process.env.NODE_ENV !== "production") {
    globalPrisma.prismaAgendamentos = prisma;
  }

  return prisma;
}
