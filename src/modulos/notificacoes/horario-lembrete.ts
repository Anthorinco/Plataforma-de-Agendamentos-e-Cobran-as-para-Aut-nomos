export function calcularHorarioLembrete(inicio: Date, horasAntes: 2 | 24, agora: Date): Date | null {
  const desejada = new Date(inicio.getTime() - horasAntes * 60 * 60_000);
  if (horasAntes === 2 && desejada <= agora) return null;
  return desejada > agora ? desejada : agora;
}
