import { z } from "zod";

export const regraCobrancaSchema = z.enum([
  "PRESENCIAL",
  "SINAL",
  "INTEGRAL_ANTECIPADO",
]);

export const tipoLocalSchema = z.enum([
  "ENDERECO_FIXO",
  "DOMICILIO_CLIENTE",
  "LOCAL_COMBINADO",
]);

export const salvarServicoSchema = z
  .object({
    servicoId: z.string().cuid().nullable(),
    nome: z.string().trim().min(1).max(120),
    descricao: z.string().trim().max(1_000).nullable(),
    duracaoMinutos: z.number().int().min(1).max(1_440),
    intervaloAposMinutos: z.number().int().min(0).max(1_440),
    precoCentavos: z.number().int().min(0).max(100_000_000),
    regraCobranca: regraCobrancaSchema,
    valorSinalCentavos: z.number().int().positive().nullable(),
    tipoLocal: tipoLocalSchema,
  })
  .strict()
  .superRefine((servico, contexto) => {
    if (
      servico.regraCobranca === "SINAL" &&
      (servico.valorSinalCentavos === null ||
        servico.valorSinalCentavos > servico.precoCentavos)
    ) {
      contexto.addIssue({
        code: "custom",
        path: ["valorSinalCentavos"],
        message: "O sinal deve ser maior que zero e não superar o preço.",
      });
    }

    if (
      servico.regraCobranca !== "SINAL" &&
      servico.valorSinalCentavos !== null
    ) {
      contexto.addIssue({
        code: "custom",
        path: ["valorSinalCentavos"],
        message: "O sinal só é permitido para cobrança do tipo SINAL.",
      });
    }
  });

export const alterarStatusServicoSchema = z
  .object({ servicoId: z.string().cuid(), ativo: z.boolean() })
  .strict();

export const listarServicosPublicosSchema = z
  .object({ perfilSlug: z.string().trim().min(3).max(80) })
  .strict();
