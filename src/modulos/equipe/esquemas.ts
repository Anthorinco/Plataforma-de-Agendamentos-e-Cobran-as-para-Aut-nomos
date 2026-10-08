import { z } from "zod";

export const salvarMembroEquipeSchema = z
  .object({
    membroEquipeId: z.string().cuid().nullable(),
    nome: z
      .string()
      .trim()
      .min(2, "Informe o nome do profissional.")
      .max(120, "Use até 120 caracteres."),
    ativo: z.boolean(),
    atendeTodosServicos: z.boolean(),
    servicoIds: z.array(z.string().cuid()).max(200),
    usaGradeDoPerfil: z.boolean(),
  })
  .strict()
  .superRefine((dados, contexto) => {
    if (!dados.atendeTodosServicos && dados.servicoIds.length === 0) {
      contexto.addIssue({
        code: "custom",
        path: ["servicoIds"],
        message: "Selecione pelo menos um serviço para este profissional.",
      });
    }
    if (new Set(dados.servicoIds).size !== dados.servicoIds.length) {
      contexto.addIssue({
        code: "custom",
        path: ["servicoIds"],
        message: "Selecione serviços diferentes.",
      });
    }
  });

export const listarEquipePublicaSchema = z
  .object({
    perfilSlug: z.string().trim().min(3).max(80),
  })
  .strict();
