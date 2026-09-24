import { z } from "zod";

export const iniciarCheckoutAssinaturaSchema = z.object({
  ciclo: z.enum(["MENSAL", "ANUAL"]),
});

export const cancelarAssinaturaSchema = z.void().optional();
