import { z } from "zod";

import type {
  ErroActionDTO,
  ResultadoAction,
} from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { registrarErroOperacional } from "@/compartilhado/log-operacional";

function traduzirErro(erro: unknown): ErroActionDTO {
  if (erro instanceof ErroAplicacao) {
    return {
      codigo: erro.codigo,
      mensagem: erro.message,
      campos: erro.campos,
    };
  }

  const codigoPrisma =
    typeof erro === "object" && erro !== null && "code" in erro
      ? String(erro.code)
      : null;
  const metadadosPrisma = (() => {
    if (typeof erro !== "object" || erro === null || !("meta" in erro)) {
      return "";
    }

    try {
      return JSON.stringify(erro.meta);
    } catch {
      return String(erro.meta);
    }
  })();

  if (
    codigoPrisma === "P2004" ||
    (codigoPrisma === "P2010" &&
      (metadadosPrisma.includes("23P01") ||
        metadadosPrisma.includes("Reserva_sem_sobreposicao_ativa")))
  ) {
    return {
      codigo: "CONFLITO",
      mensagem: "O horário não está mais disponível.",
      campos: [],
    };
  }

  if (codigoPrisma === "P2002") {
    return {
      codigo: "CONFLITO",
      mensagem: "Já existe um registro com esses dados.",
      campos: [],
    };
  }

  if (
    codigoPrisma === "P2034" ||
    (codigoPrisma === "P2010" &&
      (metadadosPrisma.includes("40001") ||
        metadadosPrisma.includes("40P01")))
  ) {
    return {
      codigo: "CONFLITO",
      mensagem: "Os dados mudaram durante a operação. Tente novamente.",
      campos: [],
    };
  }

  if (codigoPrisma === "P2025") {
    return {
      codigo: "NAO_ENCONTRADO",
      mensagem: "O registro solicitado não foi encontrado.",
      campos: [],
    };
  }

  registrarErroOperacional("server_action_falhou", erro);
  console.error("[SERVER_ACTION_ERRO]:", erro);

  return {
    codigo: "ERRO_INTERNO",
    mensagem: "Não foi possível concluir a operação.",
    campos: [],
  };
}

export async function executarComValidacao<
  TSchema extends z.ZodType,
  TOutput,
>(
  schema: TSchema,
  input: unknown,
  executar: (dados: z.output<TSchema>) => Promise<TOutput>,
): Promise<ResultadoAction<TOutput>> {
  const resultadoValidacao = schema.safeParse(input);

  if (!resultadoValidacao.success) {
    const campos = Object.entries(
      z.flattenError(resultadoValidacao.error).fieldErrors,
    ).map(([campo, mensagens]) => ({
      campo,
      mensagens: Array.isArray(mensagens)
        ? mensagens.filter((mensagem): mensagem is string =>
            typeof mensagem === "string",
          )
        : [],
    }));

    return {
      sucesso: false,
      erro: {
        codigo: "DADOS_INVALIDOS",
        mensagem: "Revise os dados informados.",
        campos,
      },
    };
  }

  try {
    return {
      sucesso: true,
      dados: await executar(resultadoValidacao.data),
    };
  } catch (erro) {
    return { sucesso: false, erro: traduzirErro(erro) };
  }
}
