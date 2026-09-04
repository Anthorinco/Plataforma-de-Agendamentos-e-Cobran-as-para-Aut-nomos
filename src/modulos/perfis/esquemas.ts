import { z } from "zod";

import { normalizarTelefoneParaE164 } from "@/compartilhado/telefone";

const textoObrigatorio = (maximo: number) => z.string().trim().min(1).max(maximo);
const textoOpcional = (maximo: number) => z.string().trim().max(maximo).nullable();

export const categoriaProfissionalSchema = z
  .string()
  .trim()
  .min(2, "Informe a profissão ou área de atuação.")
  .max(60, "A profissão deve ter no máximo 60 caracteres.");

export const salvarPerfilProfissionalSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(3)
      .max(80)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    nomePublico: textoObrigatorio(100),
    categoria: categoriaProfissionalSchema,
    biografia: textoOpcional(1_000),
    telefoneWhatsapp: z
      .string()
      .trim()
      .transform((val) => normalizarTelefoneParaE164(val))
      .pipe(
        z
          .string()
          .regex(
            /^55\d{10,11}$/,
            "Informe um número de WhatsApp válido com DDD.",
          ),
      ),
    instagram: textoOpcional(100),
    enderecoCompleto: textoOpcional(300),
    instrucoesCobrancaExterna: textoOpcional(500),
    cidade: textoObrigatorio(100),
    estado: z.string().regex(/^[A-Z]{2}$/),
    fusoHorario: textoObrigatorio(100).refine(
      (fuso) => {
        try {
          new Intl.DateTimeFormat("pt-BR", { timeZone: fuso }).format();
          return true;
        } catch {
          return false;
        }
      },
      { message: "Fuso horário inválido." },
    ),
    antecedenciaMinimaMinutos: z.number().int().min(0).max(10_080),
    janelaAgendamentoDias: z.number().int().min(1).max(365),
  })
  .strict();

export const buscarDiretorioSchema = z
  .object({
    categoria: z.string().trim().max(60).nullable(),
    cidade: textoOpcional(100),
    busca: textoOpcional(100),
    paginacao: z
      .object({
        pagina: z.number().int().min(1).default(1),
        itensPorPagina: z.number().int().min(1).max(50).default(12),
      })
      .strict(),
  })
  .strict();

export const obterPerfilPublicoSchema = z
  .object({
    slug: z.string().trim().min(1),
  })
  .strict();
