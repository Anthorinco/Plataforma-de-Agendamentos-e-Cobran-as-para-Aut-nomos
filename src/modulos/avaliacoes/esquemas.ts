import { z } from "zod";

const perfilSlugSchema = z.string().trim().min(3).max(80);
const tokenTurnstileSchema = z.string().min(10).max(2_048);

export const listarAvaliacoesSchema = z
  .object({
    perfilSlug: perfilSlugSchema,
    paginacao: z
      .object({
        pagina: z.number().int().positive(),
        itensPorPagina: z.number().int().min(1).max(50),
      })
      .strict(),
  })
  .strict();

export const enviarAvaliacaoSchema = z
  .object({
    perfilSlug: perfilSlugSchema,
    nomeAutor: z.string().trim().min(2).max(120),
    nota: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
    ]),
    comentario: z.string().trim().min(3).max(2_000),
    tokenTurnstile: tokenTurnstileSchema,
    tokenReserva: z.string().uuid("O identificador do atendimento é inválido.").nullable().optional(),
  })
  .strict();

export const denunciarAvaliacaoSchema = z
  .object({
    avaliacaoId: z.string().cuid(),
    emailContato: z.email().max(254),
    motivo: z.string().trim().min(3).max(2_000),
    tokenTurnstile: tokenTurnstileSchema,
  })
  .strict();
