import { z } from "zod";

export const iniciarCheckoutAssinaturaSchema = z
  .object({
    urlSucesso: z.url(),
    urlCancelamento: z.url(),
  })
  .strict();

export const abrirPortalAssinaturaSchema = z
  .object({ urlRetorno: z.url() })
  .strict();
