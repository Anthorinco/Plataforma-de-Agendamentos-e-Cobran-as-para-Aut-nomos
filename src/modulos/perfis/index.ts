export type CategoriaProfissional =
  | "TATUAGEM"
  | "BARBEARIA"
  | "MAQUIAGEM";

export type ConfiguracaoPerfilProfissional = Readonly<{
  slug: string;
  nomePublico: string;
  categoria: CategoriaProfissional;
  telefoneWhatsapp: string;
  cidade: string;
  estado: string;
  fusoHorario: string;
  antecedenciaMinimaMinutos: number;
  janelaAgendamentoDias: number;
}>;

function exigirTexto(valor: string, nome: string) {
  if (!valor.trim()) {
    throw new Error(`${nome} precisa ser informado.`);
  }
}

export function validarPerfilProfissional(
  perfil: ConfiguracaoPerfilProfissional,
) {
  exigirTexto(perfil.nomePublico, "O nome público");
  exigirTexto(perfil.telefoneWhatsapp, "O WhatsApp");
  exigirTexto(perfil.cidade, "A cidade");
  exigirTexto(perfil.fusoHorario, "O fuso horário");

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(perfil.slug)) {
    throw new Error(
      "O link público deve usar apenas letras minúsculas, números e hífens.",
    );
  }

  if (!/^[A-Z]{2}$/.test(perfil.estado)) {
    throw new Error("A sigla do estado deve ter duas letras maiúsculas.");
  }

  if (
    !Number.isSafeInteger(perfil.antecedenciaMinimaMinutos) ||
    perfil.antecedenciaMinimaMinutos < 0
  ) {
    throw new Error("A antecedência mínima não pode ser negativa.");
  }

  if (
    !Number.isSafeInteger(perfil.janelaAgendamentoDias) ||
    perfil.janelaAgendamentoDias <= 0
  ) {
    throw new Error("A janela da agenda deve ser um número inteiro positivo.");
  }
}
