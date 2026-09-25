export function formatarDinheiro(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(centavos / 100);
}

export function formatarDuracao(minutos: number) {
  const horas = Math.floor(minutos / 60);
  const restante = minutos % 60;

  if (!horas) return `${restante} min`;
  if (!restante) return `${horas} h`;
  return `${horas} h ${restante} min`;
}

export function formatarDataHora(dataISO: string, fusoHorario: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false,
    hourCycle: "h23",
    timeZone: fusoHorario,
  }).format(new Date(dataISO));
}

export function formatarHora(dataISO: string, fusoHorario: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    hourCycle: "h23",
    timeZone: fusoHorario,
  }).format(new Date(dataISO));
}
