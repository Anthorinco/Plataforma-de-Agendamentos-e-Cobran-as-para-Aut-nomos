export type AbaAgenda = "reservas" | "horarios" | "bloqueios";

const abasAgenda: readonly AbaAgenda[] = ["reservas", "horarios", "bloqueios"];

export function normalizarAbaAgenda(valor: string | undefined): AbaAgenda {
  return abasAgenda.includes(valor as AbaAgenda)
    ? (valor as AbaAgenda)
    : "reservas";
}
