export type OpcaoCategoriaProfissional = Readonly<{
  id: string;
  rotulo: string;
}>;

/**
 * Categorias oficiais e padronizadas disponíveis para filtragem e seleção.
 * Apenas categorias curadas entram nesta lista para evitar sobrecarga no banco de dados e spam público.
 */
export const OPCOES_CATEGORIA_PROFISSIONAL = [
  { id: "TATUAGEM", rotulo: "Tatuador(a) / Piercer" },
  { id: "BARBEARIA", rotulo: "Barbeiro(a)" },
  { id: "CABELEIREIRO", rotulo: "Cabeleireiro(a)" },
  { id: "MANICURE", rotulo: "Manicure & Pedicure" },
  { id: "MAQUIAGEM", rotulo: "Maquiador(a)" },
  { id: "ESTETICA", rotulo: "Esteticista / Lash & Brow" },
  { id: "MICROPIGMENTACAO", rotulo: "Micropigmentador(a)" },
  { id: "DEPILACAO", rotulo: "Depilador(a)" },
  { id: "MASSOTERAPIA", rotulo: "Massoterapeuta / Massagista" },
  { id: "FISIOTERAPIA", rotulo: "Fisioterapeuta" },
  { id: "PODOLOGIA", rotulo: "Podólogo(a)" },
  { id: "PERSONAL_TRAINER", rotulo: "Personal Trainer / Instrutor(a)" },
  { id: "PSICOLOGIA", rotulo: "Psicólogo(a) / Terapeuta" },
  { id: "NUTRICIONISTA", rotulo: "Nutricionista" },
  { id: "FOTOGRAFIA", rotulo: "Fotógrafo(a) / Videomaker" },
  { id: "CONSULTORIA", rotulo: "Consultor(a) / Mentor(a)" },
  { id: "AULAS_PARTICULARES", rotulo: "Professor(a) / Aulas Particulares" },
  { id: "PET_CARE", rotulo: "Veterinário(a) / Banho & Tosa" },
  { id: "DESIGNER", rotulo: "Designer / Ilustrador(a)" },
  { id: "ARTESANATO", rotulo: "Artesão(ã) / Trabalhos Manuais" },
] as const satisfies readonly OpcaoCategoriaProfissional[];

export const VALOR_CATEGORIA_OUTROS = "OUTROS" as const;

export const OPCAO_CATEGORIA_OUTROS: OpcaoCategoriaProfissional = {
  id: VALOR_CATEGORIA_OUTROS,
  rotulo: "Outros (escreva o nome da profissão)",
} as const;

/**
 * Lista de opções para o formulário de cadastro/edição de perfil.
 * Contém as categorias oficiais mais a opção "Outros".
 */
export const OPCOES_CATEGORIA_FORMULARIO: readonly OpcaoCategoriaProfissional[] = [
  ...OPCOES_CATEGORIA_PROFISSIONAL,
  OPCAO_CATEGORIA_OUTROS,
];

export function ehCategoriaPadrao(valor: string): boolean {
  return OPCOES_CATEGORIA_PROFISSIONAL.some((opcao) => opcao.id === valor);
}

export function ehCategoriaProfissional(valor: string): boolean {
  if (typeof valor !== "string") return false;
  const limpo = valor.trim();
  return (
    ehCategoriaPadrao(limpo) ||
    limpo === VALOR_CATEGORIA_OUTROS ||
    (limpo.length >= 2 && limpo.length <= 60)
  );
}

export function obterRotuloCategoriaProfissional(categoria: string): string {
  if (!categoria) return "";
  const encontrada = OPCOES_CATEGORIA_PROFISSIONAL.find(
    (opcao) => opcao.id.toUpperCase() === categoria.toUpperCase(),
  );
  if (encontrada) return encontrada.rotulo;
  if (categoria.toUpperCase() === VALOR_CATEGORIA_OUTROS) {
    return "Outros";
  }
  return categoria;
}
