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
const tokenSchema = z.string().uuid();
const intervaloSchema = z
  .object({ inicio: dataHoraSchema, fim: dataHoraSchema })
  .refine(({ inicio, fim }) => new Date(inicio) < new Date(fim), {
    path: ["fim"],
    message: "O fim deve ocorrer depois do início.",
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
    message: "O fim deve ocorrer depois do início.",
  });

export const salvarGradeSemanalSchema = z
  .object({ janelas: z.array(janelaAtendimentoSchema).max(70) })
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
          message: "As janelas do mesmo dia não podem se sobrepor.",
        });
      }
    }
  });

export const listarBloqueiosAgendaSchema = intervaloSchema;
export const criarBloqueioAgendaSchema = intervaloSchema.extend({
  motivo: z.string().trim().max(300).nullable(),
});
export const removerBloqueioAgendaSchema = z
  .object({ bloqueioId: idSchema })
  .strict();

export const calcularHorariosDisponiveisSchema = z
  .object({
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
    message: "Não repita serviços.",
  });

const clienteReservaSchema = z
  .object({
    nome: z.string().trim().min(2).max(120),
    email: z.email().max(254),
    telefoneWhatsapp: z
      .string()
      .trim()
      .transform((val) => normalizarTelefoneParaE164(val))
      .pipe(
        z
          .string()
          .regex(
            /^55\d{10,11}$/,
            "Informe um telefone válido com DDD.",
          ),
      ),
  })
  .strict();

export const criarReservaSchema = z
  .object({
    perfilSlug: z.string().trim().min(3).max(80),
    servicoIds: z.array(idSchema).min(1).max(20),
    inicio: dataHoraSchema,
    cliente: clienteReservaSchema,
    observacoes: z.string().trim().max(1_000).nullable(),
  })
  .strict()
  .refine(({ servicoIds }) => new Set(servicoIds).size === servicoIds.length, {
    path: ["servicoIds"],
    message: "Não repita serviços.",
  });

export const obterReservaPublicaSchema = z
  .object({ tokenReserva: tokenSchema })
  .strict();
export const informarPagamentoSchema = obterReservaPublicaSchema;

export const decidirReservaSchema = z
  .object({
    reservaId: idSchema,
    decisao: z.enum(["CONFIRMAR", "RECUSAR"]),
    motivo: z.string().trim().max(500).nullable(),
  })
  .strict()
  .superRefine(({ decisao, motivo }, contexto) => {
    if (decisao === "RECUSAR" && !motivo) {
      contexto.addIssue({
        code: "custom",
        path: ["motivo"],
        message: "Informe o motivo da recusa.",
      });
    }
  });

export const solicitarAlteracaoReservaSchema = z
  .object({
    tokenReserva: tokenSchema,
    tipo: z.enum(["CANCELAMENTO", "REMARCACAO"]),
    motivo: z.string().trim().min(3).max(500),
    novoInicio: dataHoraSchema.nullable(),
  })
  .strict()
  .superRefine(({ tipo, novoInicio }, contexto) => {
    if (tipo === "REMARCACAO" && !novoInicio) {
      contexto.addIssue({
        code: "custom",
        path: ["novoInicio"],
        message: "Escolha o novo horário.",
      });
    }
    if (tipo === "CANCELAMENTO" && novoInicio) {
      contexto.addIssue({
        code: "custom",
        path: ["novoInicio"],
        message: "Cancelamentos não recebem um novo horário.",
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
  .extend({ estados: z.array(estadoReservaSchema).max(9) })
  .refine(({ estados }) => new Set(estados).size === estados.length, {
    path: ["estados"],
    message: "Não repita estados.",
  });
