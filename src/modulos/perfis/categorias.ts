import type { CategoriaProfissional } from "@/modulos/perfis/contratos";

export type OpcaoCategoriaProfissional = Readonly<{
  id: CategoriaProfissional;
  rotulo: string;
}>;

export const OPCOES_CATEGORIA_PROFISSIONAL = [
  { id: "TATUAGEM", rotulo: "Tatuagem" },
  { id: "BARBEARIA", rotulo: "Barbearia" },
  { id: "MAQUIAGEM", rotulo: "Maquiagem" },
] as const satisfies readonly OpcaoCategoriaProfissional[];

export function ehCategoriaProfissional(
  valor: string,
): valor is CategoriaProfissional {
  return OPCOES_CATEGORIA_PROFISSIONAL.some((opcao) => opcao.id === valor);
}

export function obterRotuloCategoriaProfissional(categoria: string): string {
  return (
    OPCOES_CATEGORIA_PROFISSIONAL.find((opcao) => opcao.id === categoria)
      ?.rotulo ?? categoria
  );
}
