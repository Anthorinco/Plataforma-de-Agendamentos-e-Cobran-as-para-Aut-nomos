import { z } from "zod";

import { normalizarTelefoneParaE164 } from "@/compartilhado/telefone";
import { OPCOES_CATEGORIA_PROFISSIONAL } from "@/modulos/perfis/categorias";

const textoOpcional = (maximo: number) => z.string().trim().max(maximo).nullable();

export const categoriaProfissionalSchema = z.string().refine(
  (categoria) => OPCOES_CATEGORIA_PROFISSIONAL.some((opcao) => opcao.id === categoria),
  "Selecione barbearia ou salão de beleza.",
);

export const salvarPerfilProfissionalSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(3, "O link público deve ter no mínimo 3 caracteres.")
      .max(80, "O link público deve ter no máximo 80 caracteres.")
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "O link público deve usar apenas letras minúsculas, números e hífens (ex.: meu-negocio).",
      ),
    nomePublico: z
      .string()
      .trim()
      .min(1, "Informe o nome comercial ou como prefere ser chamado.")
      .max(100, "O nome deve ter no máximo 100 caracteres."),
    categoria: categoriaProfissionalSchema,
    biografia: textoOpcional(1_000),
    corDestaque: z.enum(["#D97706", "#059669", "#DC2626", "#2563EB"]).nullable().default(null),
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
    cidade: z
      .string()
      .trim()
      .min(1, "Informe a cidade onde realiza seus atendimentos.")
      .max(100, "O nome da cidade deve ter no máximo 100 caracteres."),
    estado: z
      .string()
      .regex(/^[A-Z]{2}$/, "A sigla do estado deve ter duas letras maiúsculas (ex.: SP, RJ, AL)."),
    fusoHorario: z
      .string()
      .trim()
      .min(1, "Selecione o fuso horário da sua região.")
      .max(100)
      .refine(
        (fuso) => {
          try {
            new Intl.DateTimeFormat("pt-BR", { timeZone: fuso }).format();
            return true;
          } catch {
            return false;
          }
        },
        { message: "Selecione um fuso horário válido da lista." },
      ),
    antecedenciaMinimaMinutos: z
      .number()
      .int("A antecedência deve ser um número inteiro de minutos.")
      .min(0, "A antecedência mínima não pode ser negativa.")
      .max(10_080, "A antecedência mínima não pode ultrapassar 7 dias."),
    janelaAgendamentoDias: z
      .number()
      .int("A janela de agendamento deve ser em dias inteiros.")
      .min(1, "A agenda deve abrir com pelo menos 1 dia de antecedência.")
      .max(365, "A agenda pode abrir no máximo até 365 dias para frente."),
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
