"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";
import { executarComValidacao } from "@/compartilhado/validacao-action";

const esquema = z.object({ reservaId: z.string().min(1), observacoes: z.string().trim().max(1_000) }).strict();

export async function salvarObservacaoClienteAction(input: z.input<typeof esquema>): Promise<ResultadoAction<{ observacoes: string }>> {
  return executarComValidacao(esquema, input, async (dados) => {
    const perfil = await exigirPerfilProfissional(true);
    const prisma = await obterPrisma();
    const reserva = await prisma.reserva.findFirst({
      where: { id: dados.reservaId, perfilProfissionalId: perfil.id },
      select: { clienteTelefoneWhatsapp: true },
    });
    if (!reserva) throw new ErroAplicacao("NAO_ENCONTRADO", "Cliente não encontrado.");
    const registro = await prisma.clienteProfissional.upsert({
      where: { perfilProfissionalId_telefoneWhatsapp: { perfilProfissionalId: perfil.id, telefoneWhatsapp: reserva.clienteTelefoneWhatsapp } },
      update: { observacoes: dados.observacoes },
      create: { perfilProfissionalId: perfil.id, telefoneWhatsapp: reserva.clienteTelefoneWhatsapp, observacoes: dados.observacoes },
    });
    revalidatePath("/painel/clientes");
    revalidatePath(`/painel/clientes/${dados.reservaId}`);
    return { observacoes: registro.observacoes };
  });
}
