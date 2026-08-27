export type RegraCobranca =
  | "PRESENCIAL"
  | "SINAL"
  | "INTEGRAL_ANTECIPADO";

export type TipoLocal =
  | "ENDERECO_FIXO"
  | "DOMICILIO_CLIENTE"
  | "LOCAL_COMBINADO";

export type ServicoParaReserva = Readonly<{
  nome: string;
  duracaoMinutos: number;
  intervaloAposMinutos: number;
  precoCentavos: number;
  regraCobranca: RegraCobranca;
  valorSinalCentavos: number | null;
  tipoLocal: TipoLocal;
}>;

export type ResumoCombinacaoServicos = Readonly<{
  quantidadeServicos: number;
  duracaoAtendimentoMinutos: number;
  duracaoOcupacaoAgendaMinutos: number;
  precoTotalCentavos: number;
  valorAntecipadoCentavos: number;
  tipoLocal: TipoLocal;
}>;

export function converterReaisParaCentavos(valor: string): number | null {
  const normalizado = valor.trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalizado)) return null;

  const centavos = Math.round(Number(normalizado) * 100);
  return Number.isSafeInteger(centavos) ? centavos : null;
}

function calcularValorAntecipado(servico: ServicoParaReserva) {
  if (servico.regraCobranca === "INTEGRAL_ANTECIPADO") {
    return servico.precoCentavos;
  }

  if (servico.regraCobranca === "SINAL") {
    return servico.valorSinalCentavos ?? 0;
  }

  return 0;
}

function validarServico(servico: ServicoParaReserva) {
  if (!servico.nome.trim()) {
    throw new Error("O serviço precisa ter um nome.");
  }

  if (
    !Number.isSafeInteger(servico.duracaoMinutos) ||
    servico.duracaoMinutos <= 0
  ) {
    throw new Error(
      "A duração do serviço precisa ser um número inteiro positivo.",
    );
  }

  if (
    !Number.isSafeInteger(servico.intervaloAposMinutos) ||
    servico.intervaloAposMinutos < 0
  ) {
    throw new Error("O intervalo do serviço não pode ser negativo.");
  }

  if (
    !Number.isSafeInteger(servico.precoCentavos) ||
    servico.precoCentavos < 0
  ) {
    throw new Error("O preço do serviço não pode ser negativo.");
  }

  if (
    servico.regraCobranca === "SINAL" &&
    (!Number.isSafeInteger(servico.valorSinalCentavos) ||
      !servico.valorSinalCentavos ||
      servico.valorSinalCentavos > servico.precoCentavos)
  ) {
    throw new Error(
      "O sinal precisa ser maior que zero e não pode superar o preço.",
    );
  }
}

export function calcularCombinacaoServicos(
  servicos: readonly ServicoParaReserva[],
): ResumoCombinacaoServicos {
  const [primeiroServico, ...demaisServicos] = servicos;

  if (!primeiroServico) {
    throw new Error("Selecione pelo menos um serviço.");
  }

  servicos.forEach(validarServico);

  if (
    demaisServicos.some(
      (servico) => servico.tipoLocal !== primeiroServico.tipoLocal,
    )
  ) {
    throw new Error("Os serviços escolhidos precisam usar o mesmo local.");
  }

  return demaisServicos.reduce<ResumoCombinacaoServicos>(
    (resumo, servico) => ({
      ...resumo,
      quantidadeServicos: resumo.quantidadeServicos + 1,
      duracaoAtendimentoMinutos:
        resumo.duracaoAtendimentoMinutos + servico.duracaoMinutos,
      duracaoOcupacaoAgendaMinutos:
        resumo.duracaoOcupacaoAgendaMinutos +
        servico.duracaoMinutos +
        servico.intervaloAposMinutos,
      precoTotalCentavos:
        resumo.precoTotalCentavos + servico.precoCentavos,
      valorAntecipadoCentavos:
        resumo.valorAntecipadoCentavos + calcularValorAntecipado(servico),
    }),
    {
      quantidadeServicos: 1,
      duracaoAtendimentoMinutos: primeiroServico.duracaoMinutos,
      duracaoOcupacaoAgendaMinutos:
        primeiroServico.duracaoMinutos + primeiroServico.intervaloAposMinutos,
      precoTotalCentavos: primeiroServico.precoCentavos,
      valorAntecipadoCentavos: calcularValorAntecipado(primeiroServico),
      tipoLocal: primeiroServico.tipoLocal,
    },
  );
}
