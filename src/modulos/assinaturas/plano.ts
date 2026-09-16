export const PLANO_MENSAL_LEGADO = {
  nome: "Mensal",
  precoCentavos: 2_999,
  descricaoPreco: "por mês",
} as const;

export const PLANO_MENSAL = {
  nome: "Mensal",
  precoCentavos: 3_990,
  descricaoPreco: "por mês",
} as const;

export const PLANO_ANUAL = {
  nome: "Anual",
  precoCentavos: 35_880,
  precoMensalEquivalenteCentavos: 2_990,
  economiaAnualCentavos: PLANO_MENSAL.precoCentavos * 12 - 35_880,
} as const;

export type CicloAssinatura = "MENSAL" | "ANUAL";
