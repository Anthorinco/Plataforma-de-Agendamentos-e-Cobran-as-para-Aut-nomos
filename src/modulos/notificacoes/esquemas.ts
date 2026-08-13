import { z } from "zod";

export const obterAtalhoWhatsappSchema = z.discriminatedUnion("origem", [
  z
    .object({
      origem: z.literal("CLIENTE"),
      tokenReserva: z.string().uuid(),
      reservaId: z.null(),
      destinatario: z.literal("PROFISSIONAL"),
    })
    .strict(),
  z
    .object({
      origem: z.literal("PROFISSIONAL"),
      tokenReserva: z.null(),
      reservaId: z.string().cuid(),
      destinatario: z.literal("CLIENTE"),
    })
    .strict(),
]);

export const processarLembretesSchema = z
  .object({ executadoEm: z.iso.datetime({ offset: true }) })
  .strict();
