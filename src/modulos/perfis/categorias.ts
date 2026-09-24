export type OpcaoCategoriaProfissional = Readonly<{
  id: string;
  rotulo: string;
}>;

export const OPCOES_CATEGORIA_PROFISSIONAL = [
  { id: "BARBEARIA", rotulo: "Barbearia" },
  { id: "SALAO_BELEZA", rotulo: "Salão de beleza" },
] as const satisfies readonly OpcaoCategoriaProfissional[];

// Perfis antigos de serviços de salão continuam disponíveis até serem editados.
export const CATEGORIAS_ANTIGAS_SALAO = [
  "CABELEIREIRO",
  "MANICURE",
  "MAQUIAGEM",
  "ESTETICA",
  "MICROPIGMENTACAO",
  "DEPILACAO",
] as const;

export const CATEGORIAS_NEGOCIO_PERMITIDAS = [
  ...OPCOES_CATEGORIA_PROFISSIONAL.map((opcao) => opcao.id),
  ...CATEGORIAS_ANTIGAS_SALAO,
];

export function ehCategoriaPadrao(valor: string): boolean {
  return OPCOES_CATEGORIA_PROFISSIONAL.some((opcao) => opcao.id === valor);
}

export function ehCategoriaNegocioPermitida(valor: string): boolean {
  return CATEGORIAS_NEGOCIO_PERMITIDAS.some((categoria) => categoria === valor);
}

export function normalizarCategoriaNegocio(categoria: string): string {
  return CATEGORIAS_ANTIGAS_SALAO.some((antiga) => antiga === categoria)
    ? "SALAO_BELEZA"
    : categoria;
}

export function obterRotuloCategoriaProfissional(categoria: string): string {
  const normalizada = normalizarCategoriaNegocio(categoria);
  return OPCOES_CATEGORIA_PROFISSIONAL.find((opcao) => opcao.id === normalizada)?.rotulo ??
    "Tipo de negócio não disponível";
}
