import { z } from "zod";

export const iniciarCheckoutAssinaturaSchema = z.object({
  ciclo: z.enum(["MENSAL", "ANUAL"]),
});

export const cancelarAssinaturaSchema = z.void().optional();

export const consultarStatusPixSchema = z.object({
  pagamentoId: z.string().trim().min(1, "ID do pagamento é obrigatório."),
});

