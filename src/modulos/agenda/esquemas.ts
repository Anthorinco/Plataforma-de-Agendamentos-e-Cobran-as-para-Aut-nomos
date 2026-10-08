import { z } from "zod";

import { normalizarTelefoneParaE164 } from "@/compartilhado/telefone";

export const estadoReservaSchema = z.enum([
  "AGUARDANDO_PAGAMENTO",
  "AGUARDANDO_CONFIRMACAO",
  "CONFIRMADA",
  "ALTERACAO_SOLICITADA",
  "RECUSADA",
  "CANCELADA",
  "EXPIRADA",
  "CONCLUIDA",
  "NAO_COMPARECEU",
]);

const dataHoraSchema = z.iso.datetime({ offset: true });
const idSchema = z.string().cuid();
const membroEquipeIdSchema = idSchema.nullable().optional();
const tokenSchema = z.string().uuid();
const intervaloSchema = z
  .object({ inicio: dataHoraSchema, fim: dataHoraSchema })
  .refine(({ inicio, fim }) => new Date(inicio) < new Date(fim), {
    path: ["fim"],
    message: "O horário de término deve ser posterior ao horário de início.",
  });

const janelaAtendimentoSchema = z
  .object({
    diaDaSemana: z.number().int().min(0).max(6),
    inicioMinutos: z.number().int().min(0).max(1_439),
    fimMinutos: z.number().int().min(1).max(1_440),
  })
  .strict()
  .refine(({ inicioMinutos, fimMinutos }) => inicioMinutos < fimMinutos, {
    path: ["fimMinutos"],
    message: "O horário de término deve ser posterior ao horário de início.",
  });

export const salvarGradeSemanalSchema = z
  .object({ janelas: z.array(janelaAtendimentoSchema).max(70), membroEquipeId: membroEquipeIdSchema })
  .strict()
  .superRefine(({ janelas }, contexto) => {
    for (let indice = 0; indice < janelas.length; indice += 1) {
      const janela = janelas[indice];
      const sobreposta = janelas.slice(indice + 1).some(
        (outra) =>
          outra.diaDaSemana === janela.diaDaSemana &&
          janela.inicioMinutos < outra.fimMinutos &&
          outra.inicioMinutos < janela.fimMinutos,
      );
      if (sobreposta) {
        contexto.addIssue({
          code: "custom",
          path: ["janelas", indice],
          message: "Não é permitido ter horários sobrepostos no mesmo dia da semana.",
        });
      }
    }
  });

export const listarBloqueiosAgendaSchema = intervaloSchema.extend({ membroEquipeId: membroEquipeIdSchema });
export const criarBloqueioAgendaSchema = intervaloSchema.extend({
  membroEquipeId: membroEquipeIdSchema,
  motivo: z.string().trim().max(300, "O motivo deve ter no máximo 300 caracteres.").nullable(),
});
export const removerBloqueioAgendaSchema = z
  .object({ bloqueioId: idSchema })
  .strict();

export const calcularHorariosDisponiveisSchema = z
  .object({
    membroEquipeId: membroEquipeIdSchema,
    tokenReserva: tokenSchema.nullable().optional(),
    perfilSlug: z.string().trim().min(3).max(80),
    servicoIds: z.array(idSchema).min(1).max(20),
    dataLocal: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine((data) => {
        const analisada = new Date(`${data}T00:00:00.000Z`);
        return (
          !Number.isNaN(analisada.getTime()) &&
          analisada.toISOString().slice(0, 10) === data
        );
      }),
  })
  .strict()
  .refine(({ servicoIds }) => new Set(servicoIds).size === servicoIds.length, {
    path: ["servicoIds"],
    message: "Selecione serviços diferentes para o agendamento.",
  });

const clienteReservaSchema = z
  .object({
    nome: z
      .string()
      .trim()
      .min(2, "Informe seu nome completo (pelo menos 2 caracteres).")
      .max(120, "O nome deve ter no máximo 120 caracteres."),
    email: z
      .email("Informe um endereço de e-mail válido (ex.: seuemail@exemplo.com).")
      .max(254, "O e-mail deve ter no máximo 254 caracteres."),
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
  })
  .strict();

export const criarReservaSchema = z
  .object({
    membroEquipeId: membroEquipeIdSchema,
    perfilSlug: z.string().trim().min(3).max(80),
    servicoIds: z.array(idSchema).min(1).max(20),
    inicio: dataHoraSchema,
    cliente: clienteReservaSchema,
    observacoes: z.string().trim().max(1_000, "As observações devem ter no máximo 1.000 caracteres.").nullable(),
    tokenTurnstile: z.string().min(10).max(2_048).nullable().optional(),
  })
  .strict()
  .refine(({ servicoIds }) => new Set(servicoIds).size === servicoIds.length, {
    path: ["servicoIds"],
    message: "Selecione serviços diferentes para o agendamento.",
  });

export const obterReservaPublicaSchema = z
  .object({ tokenReserva: tokenSchema })
  .strict();
export const informarPagamentoSchema = obterReservaPublicaSchema;

export const decidirReservaSchema = z
  .object({
    reservaId: idSchema,
    decisao: z.enum(["CONFIRMAR", "RECUSAR"]),
    motivo: z.string().trim().max(500, "O motivo deve ter no máximo 500 caracteres.").nullable(),
  })
  .strict()
  .superRefine(({ decisao, motivo }, contexto) => {
    if (decisao === "RECUSAR" && !motivo) {
      contexto.addIssue({
        code: "custom",
        path: ["motivo"],
        message: "Por favor, explique o motivo da recusa para o cliente entender.",
      });
    }
  });

export const solicitarAlteracaoReservaSchema = z
  .object({
    tokenReserva: tokenSchema,
    tipo: z.enum(["CANCELAMENTO", "REMARCACAO"]),
    motivo: z
      .string()
      .trim()
      .min(3, "Por favor, explique o motivo da solicitação (mínimo de 3 caracteres).")
      .max(500, "O motivo deve ter no máximo 500 caracteres."),
    novoInicio: dataHoraSchema.nullable(),
  })
  .strict()
  .superRefine(({ tipo, novoInicio }, contexto) => {
    if (tipo === "REMARCACAO" && !novoInicio) {
      contexto.addIssue({
        code: "custom",
        path: ["novoInicio"],
        message: "Por favor, escolha a nova data e o novo horário desejado.",
      });
    }
    if (tipo === "CANCELAMENTO" && novoInicio) {
      contexto.addIssue({
        code: "custom",
        path: ["novoInicio"],
        message: "Para cancelamento, não é necessário escolher um novo horário.",
      });
    }
  });

export const decidirSolicitacaoAlteracaoSchema = z
  .object({
    reservaId: idSchema,
    decisao: z.enum(["APROVAR", "RECUSAR"]),
    motivo: z.string().trim().max(500).nullable(),
  })
  .strict();

export const registrarResultadoAtendimentoSchema = z
  .object({
    reservaId: idSchema,
    resultado: z.enum(["CONCLUIDA", "NAO_COMPARECEU"]),
    pagamentoPresencialConfirmado: z.boolean(),
  })
  .strict();

export const listarAgendaSchema = intervaloSchema
  .extend({ estados: z.array(estadoReservaSchema).max(9), membroEquipeId: membroEquipeIdSchema })
  .refine(({ estados }) => new Set(estados).size === estados.length, {
    path: ["estados"],
    message: "Não repita estados.",
  });
