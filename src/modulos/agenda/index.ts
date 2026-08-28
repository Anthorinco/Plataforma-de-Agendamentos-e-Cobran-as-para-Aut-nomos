import {
  intervaloEstaContidoEm,
  intervalosSeSobrepoem,
  type IntervaloDoDia,
} from "@/modulos/agenda/regras";

export type { IntervaloDoDia } from "@/modulos/agenda/regras";

export type EntradaHorariosDisponiveis = Readonly<{
  janelas: readonly IntervaloDoDia[];
  impedimentos: readonly IntervaloDoDia[];
  duracaoOcupacaoAgendaMinutos: number;
  passoMinutos?: number;
}>;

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
  duracaoOcupacaoAgendaMinutos,
  passoMinutos = 15,
}: EntradaHorariosDisponiveis): IntervaloDoDia[] {
  if (duracaoOcupacaoAgendaMinutos === undefined) {
    throw new Error("A duração da ocupação da agenda deve ser informada");
  }
  validarInteiroPositivo(duracaoOcupacaoAgendaMinutos, "duração de ocupação da agenda");
  validarInteiroPositivo(passoMinutos, "passo");

  const duracao = duracaoOcupacaoAgendaMinutos;

  janelas.forEach((janela) => validarIntervalo(janela, "janela"));
  impedimentos.forEach((impedimento) =>
    validarIntervalo(impedimento, "impedimento"),
  );

  const horariosPorIntervalo = new Map<string, IntervaloDoDia>();

  for (const janela of janelas) {
    for (
      let inicioMinutos = janela.inicioMinutos;
      inicioMinutos + duracao <= janela.fimMinutos;
      inicioMinutos += passoMinutos
    ) {
      const horario = {
        inicioMinutos,
        fimMinutos: inicioMinutos + duracao,
      };

      if (
        intervaloEstaContidoEm(horario, janela) &&
        !impedimentos.some((impedimento) =>
          intervalosSeSobrepoem(horario, impedimento),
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
