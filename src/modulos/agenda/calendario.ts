import { dataLocalDaData, obterPartesNoFuso } from "@/modulos/agenda/regras";

export type IntervaloSemanaNoFuso = Readonly<{
  inicioLocal: string;
  fimLocalExclusivo: string;
  diasLocais: readonly string[];
  inicio: Date;
  fim: Date;
}>;

function lerDataLocal(dataLocal: string): readonly [number, number, number] {
  const correspondencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dataLocal);
  if (!correspondencia) {
    throw new RangeError("A data local deve usar o formato AAAA-MM-DD.");
  }

  const [, anoTexto, mesTexto, diaTexto] = correspondencia;
  const ano = Number(anoTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  const dataVerificacao = new Date(Date.UTC(ano, mes - 1, dia));

  if (
    dataVerificacao.getUTCFullYear() !== ano ||
    dataVerificacao.getUTCMonth() !== mes - 1 ||
    dataVerificacao.getUTCDate() !== dia
  ) {
    throw new RangeError("A data local informada não existe.");
  }

  return [ano, mes, dia];
}

export function adicionarDiasDataLocal(dataLocal: string, dias: number): string {
  const [ano, mes, dia] = lerDataLocal(dataLocal);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

export function dataLocalParaUtc(
  dataLocal: string,
  minutos: number,
  fusoHorario: string,
): Date {
  if (!Number.isInteger(minutos) || minutos < 0) {
    throw new RangeError("Os minutos devem ser um inteiro maior ou igual a zero.");
  }

  const diasAdicionais = Math.floor(minutos / (24 * 60));
  const minutosDoDia = minutos % (24 * 60);
  const dataNormalizada = adicionarDiasDataLocal(dataLocal, diasAdicionais);
  const [ano, mes, dia] = lerDataLocal(dataNormalizada);
  const hora = Math.floor(minutosDoDia / 60);
  const minuto = minutosDoDia % 60;
  const desejadoComoUtc = Date.UTC(ano, mes - 1, dia, hora, minuto);
  let estimativa = desejadoComoUtc;

  for (let tentativa = 0; tentativa < 4; tentativa += 1) {
    const local = obterPartesNoFuso(new Date(estimativa), fusoHorario);
    const observadoComoUtc = Date.UTC(
      local.ano,
      local.mes - 1,
      local.dia,
      local.hora,
      local.minuto,
    );
    const correcao = desejadoComoUtc - observadoComoUtc;
    estimativa += correcao;
    if (correcao === 0) break;
  }

  return new Date(estimativa);
}

export function dataHoraLocalParaUtc(
  dataHoraLocal: string,
  fusoHorario: string,
): Date {
  const correspondencia = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(
    dataHoraLocal,
  );
  if (!correspondencia) {
    throw new RangeError("A data e hora devem usar o formato AAAA-MM-DDTHH:mm.");
  }

  const [, dataLocal, horaTexto, minutoTexto] = correspondencia;
  const hora = Number(horaTexto);
  const minuto = Number(minutoTexto);
  if (hora > 23 || minuto > 59) {
    throw new RangeError("A hora local informada não existe.");
  }

  return dataLocalParaUtc(dataLocal, hora * 60 + minuto, fusoHorario);
}

export function obterHojeNoFuso(fusoHorario: string, agora: Date): string {
  return dataLocalDaData(agora, fusoHorario);
}

export function obterIntervaloMesNoFuso(mes: string, fusoHorario: string) {
  if (!/^(20\d{2}|21\d{2})-(0[1-9]|1[0-2])$/.test(mes)) {
    throw new RangeError("O mês deve usar o formato AAAA-MM.");
  }
  const [ano, numeroMes] = mes.split("-").map(Number);
  const mesSeguinte = new Date(Date.UTC(ano, numeroMes, 1)).toISOString().slice(0, 7);
  return {
    inicio: dataLocalParaUtc(`${mes}-01`, 0, fusoHorario),
    fim: dataLocalParaUtc(`${mesSeguinte}-01`, 0, fusoHorario),
  };
}

export function obterIntervaloSemanaNoFuso(
  fusoHorario: string,
  agora: Date,
): IntervaloSemanaNoFuso {
  const hojeLocal = obterHojeNoFuso(fusoHorario, agora);
  const diaDaSemana = new Date(`${hojeLocal}T00:00:00.000Z`).getUTCDay();
  const diasDesdeSegunda = diaDaSemana === 0 ? 6 : diaDaSemana - 1;
  const inicioLocal = adicionarDiasDataLocal(hojeLocal, -diasDesdeSegunda);
  const fimLocalExclusivo = adicionarDiasDataLocal(inicioLocal, 7);

  return {
    inicioLocal,
    fimLocalExclusivo,
    diasLocais: Array.from({ length: 7 }, (_, indice) =>
      adicionarDiasDataLocal(inicioLocal, indice),
    ),
    inicio: dataLocalParaUtc(inicioLocal, 0, fusoHorario),
    fim: dataLocalParaUtc(fimLocalExclusivo, 0, fusoHorario),
  };
}
