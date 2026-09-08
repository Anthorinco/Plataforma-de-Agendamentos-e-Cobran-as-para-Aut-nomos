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
    nome: z
      .string()
      .trim()
      .min(1, "Informe o nome do serviço.")
      .max(120, "O nome do serviço deve ter no máximo 120 caracteres."),
    descricao: z.string().trim().max(1_000, "A descrição deve ter no máximo 1.000 caracteres.").nullable(),
    duracaoMinutos: z
      .number()
      .int("A duração deve ser em minutos inteiros.")
      .min(1, "A duração mínima do serviço é de 1 minuto.")
      .max(1_440, "A duração máxima do serviço é de 24 horas (1.440 minutos)."),
    intervaloAposMinutos: z
      .number()
      .int("O intervalo deve ser em minutos inteiros.")
      .min(0, "O intervalo não pode ser negativo.")
      .max(1_440, "O intervalo máximo é de 24 horas (1.440 minutos)."),
    precoCentavos: z
      .number()
      .int("O preço do serviço deve ser válido.")
      .min(0, "O preço do serviço não pode ser negativo.")
      .max(100_000_000, "Valor acima do limite permitido."),
    regraCobranca: regraCobrancaSchema,
    valorSinalCentavos: z.number().int("O valor do sinal deve ser válido.").positive("O valor do sinal deve ser maior que zero.").nullable(),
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
        message: "O valor do sinal deve ser maior que zero e não pode ultrapassar o preço total do serviço.",
      });
    }

    if (
      servico.regraCobranca !== "SINAL" &&
      servico.valorSinalCentavos !== null
    ) {
      contexto.addIssue({
        code: "custom",
        path: ["valorSinalCentavos"],
        message: "O valor de sinal só deve ser preenchido quando a regra for 'Cobrar sinal'.",
      });
    }
  });

export const alterarStatusServicoSchema = z
  .object({ servicoId: z.string().cuid(), ativo: z.boolean() })
  .strict();

export const listarServicosPublicosSchema = z
  .object({ perfilSlug: z.string().trim().min(3).max(80) })
  .strict();
