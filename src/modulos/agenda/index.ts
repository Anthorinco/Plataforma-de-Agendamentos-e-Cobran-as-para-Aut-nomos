export type IntervaloDoDia = Readonly<{
  inicioMinutos: number;
  fimMinutos: number;
}>;

export type EntradaHorariosDisponiveis = Readonly<{
  janelas: readonly IntervaloDoDia[];
  impedimentos: readonly IntervaloDoDia[];
  duracaoTotalMinutos: number;
  passoMinutos?: number;
}>;

function intervalosSeCruzam(
  primeiro: IntervaloDoDia,
  segundo: IntervaloDoDia,
) {
  return (
    primeiro.inicioMinutos < segundo.fimMinutos &&
    segundo.inicioMinutos < primeiro.fimMinutos
  );
}

function validarInteiroPositivo(valor: number, nome: string) {
  if (!Number.isSafeInteger(valor) || valor <= 0) {
    throw new Error(`${nome} deve ser um número inteiro positivo`);
  }
}

function validarIntervalo(intervalo: IntervaloDoDia, nome: string) {
  const estaDentroDoDia =
    Number.isSafeInteger(intervalo.inicioMinutos) &&
    Number.isSafeInteger(intervalo.fimMinutos) &&
    intervalo.inicioMinutos >= 0 &&
    intervalo.fimMinutos <= 24 * 60;

  if (!estaDentroDoDia || intervalo.inicioMinutos >= intervalo.fimMinutos) {
    throw new Error(`${nome} possui um intervalo inválido`);
  }
}

export function gerarHorariosDisponiveis({
  janelas,
  impedimentos,
  duracaoTotalMinutos,
  passoMinutos = 15,
}: EntradaHorariosDisponiveis): IntervaloDoDia[] {
  validarInteiroPositivo(duracaoTotalMinutos, "duração total");
  validarInteiroPositivo(passoMinutos, "passo");

  janelas.forEach((janela) => validarIntervalo(janela, "janela"));
  impedimentos.forEach((impedimento) =>
    validarIntervalo(impedimento, "impedimento"),
  );

  const horariosPorIntervalo = new Map<string, IntervaloDoDia>();

  for (const janela of janelas) {
    for (
      let inicioMinutos = janela.inicioMinutos;
      inicioMinutos + duracaoTotalMinutos <= janela.fimMinutos;
      inicioMinutos += passoMinutos
    ) {
      const horario = {
        inicioMinutos,
        fimMinutos: inicioMinutos + duracaoTotalMinutos,
      };

      if (
        !impedimentos.some((impedimento) =>
          intervalosSeCruzam(horario, impedimento),
        )
      ) {
        horariosPorIntervalo.set(
          `${horario.inicioMinutos}:${horario.fimMinutos}`,
          horario,
        );
      }
    }
  }

  return [...horariosPorIntervalo.values()].sort(
    (primeiro, segundo) => primeiro.inicioMinutos - segundo.inicioMinutos,
  );
}
