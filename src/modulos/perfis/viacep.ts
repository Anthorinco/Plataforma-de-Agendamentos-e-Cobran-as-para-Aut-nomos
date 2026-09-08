export type EnderecoCep = Readonly<{
  cidade: string;
  estado: string;
  logradouro: string;
  bairro: string;
}>;

export type CodigoErroConsultaCep =
  | "CEP_INVALIDO"
  | "NAO_ENCONTRADO"
  | "RESPOSTA_INVALIDA"
  | "INDISPONIVEL"
  | "CANCELADA"
  | "TEMPO_ESGOTADO";

export class ErroConsultaCep extends Error {
  constructor(
    readonly codigo: CodigoErroConsultaCep,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = "ErroConsultaCep";
  }
}

export type AdaptadorViaCep = Readonly<{
  consultar: (cep: string, signal?: AbortSignal) => Promise<EnderecoCep>;
}>;

type Fetcher = (
  entrada: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

function normalizarCep(cep: string): string {
  const digitos = cep.replace(/\D/g, "");
  if (digitos.length !== 8) {
    throw new ErroConsultaCep("CEP_INVALIDO", "Informe um CEP válido com 8 números.");
  }
  return digitos;
}

function normalizarEndereco(endereco: EnderecoCep): EnderecoCep {
  return {
    cidade: endereco.cidade.trim(),
    estado: endereco.estado.trim().toUpperCase(),
    logradouro: endereco.logradouro.trim(),
    bairro: endereco.bairro.trim(),
  };
}

function validarRespostaViaCep(valor: unknown): EnderecoCep {
  if (!valor || typeof valor !== "object") {
    throw new ErroConsultaCep(
      "RESPOSTA_INVALIDA",
      "Não foi possível localizar o endereço deste CEP.",
    );
  }

  const dados = valor as Record<string, unknown>;
  if (dados.erro === true) {
    throw new ErroConsultaCep("NAO_ENCONTRADO", "CEP não encontrado.");
  }
  if (
    typeof dados.localidade !== "string" ||
    !dados.localidade.trim() ||
    typeof dados.uf !== "string" ||
    dados.uf.trim().length !== 2
  ) {
    throw new ErroConsultaCep(
      "RESPOSTA_INVALIDA",
      "As informações deste CEP estão incompletas.",
    );
  }

  return normalizarEndereco({
    cidade: dados.localidade,
    estado: dados.uf,
    logradouro: typeof dados.logradouro === "string" ? dados.logradouro : "",
    bairro: typeof dados.bairro === "string" ? dados.bairro : "",
  });
}

export function criarAdaptadorViaCepHttp({
  fetcher = fetch,
  timeoutMs = 5_000,
}: Readonly<{ fetcher?: Fetcher; timeoutMs?: number }> = {}): AdaptadorViaCep {
  return {
    async consultar(cep, signal) {
      const cepNormalizado = normalizarCep(cep);
      if (signal?.aborted) {
        throw new ErroConsultaCep("CANCELADA", "Consulta de CEP cancelada.");
      }

      const controlador = new AbortController();
      let tempoEsgotado = false;
      const cancelar = () => controlador.abort();
      signal?.addEventListener("abort", cancelar, { once: true });
      const temporizador = setTimeout(() => {
        tempoEsgotado = true;
        controlador.abort();
      }, timeoutMs);

      try {
        const resposta = await fetcher(
          `https://viacep.com.br/ws/${cepNormalizado}/json/`,
          { signal: controlador.signal },
        );
        if (!resposta.ok) {
          throw new ErroConsultaCep(
            "INDISPONIVEL",
            "O serviço de busca de CEP está temporariamente indisponível.",
          );
        }

        let dados: unknown;
        try {
          dados = await resposta.json();
        } catch {
          throw new ErroConsultaCep(
            "RESPOSTA_INVALIDA",
            "Não foi possível ler as informações deste CEP.",
          );
        }
        return validarRespostaViaCep(dados);
      } catch (erro) {
        if (signal?.aborted) {
          throw new ErroConsultaCep("CANCELADA", "Consulta de CEP cancelada.");
        }
        if (tempoEsgotado) {
          throw new ErroConsultaCep(
            "TEMPO_ESGOTADO",
            "A consulta de CEP demorou para responder.",
          );
        }
        if (erro instanceof ErroConsultaCep) throw erro;
        throw new ErroConsultaCep(
          "INDISPONIVEL",
          "Não foi possível consultar o CEP automaticamente.",
        );
      } finally {
        clearTimeout(temporizador);
        signal?.removeEventListener("abort", cancelar);
      }
    },
  };
}

export function criarAdaptadorViaCepMemoria(
  registros: Readonly<Record<string, EnderecoCep>>,
): AdaptadorViaCep {
  const porCep = new Map(
    Object.entries(registros).map(([cep, endereco]) => [
      normalizarCep(cep),
      normalizarEndereco(endereco),
    ]),
  );

  return {
    async consultar(cep, signal) {
      if (signal?.aborted) {
        throw new ErroConsultaCep("CANCELADA", "Consulta de CEP cancelada.");
      }
      const endereco = porCep.get(normalizarCep(cep));
      if (!endereco) {
        throw new ErroConsultaCep("NAO_ENCONTRADO", "CEP não encontrado.");
      }
      return endereco;
    },
  };
}
