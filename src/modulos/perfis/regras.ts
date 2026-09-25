import type {
  CategoriaProfissional,
  PendenciaPerfil,
} from "@/modulos/perfis/contratos";
import { ehCategoriaNegocioPermitida } from "@/modulos/perfis/categorias";

export type EstadoAssinaturaPerfil =
  | "TESTE_ATIVO"
  | "ATIVA"
  | "PAGAMENTO_ATRASADO"
  | "CANCELAMENTO_AGENDADO"
  | "INATIVA";

export type DadosParaPendenciasPerfil = Readonly<{
  nomePublico: string;
  categoria: CategoriaProfissional | null;
  telefoneWhatsapp: string;
  cidade: string;
  estado: string;
  instrucoesCobrancaExterna: string | null;
  possuiServicoAtivo: boolean;
  possuiServicoComAntecipacao: boolean;
  possuiJanelaAtendimento: boolean;
  assinatura: Readonly<{
    estado: EstadoAssinaturaPerfil;
    fimTeste: Date;
    fimPeriodoAtual: Date | null;
    mercadoPagoPreapprovalId?: string | null;
  }> | null;
  agora: Date;
}>;

export function assinaturaPermiteReservas(
  assinatura: DadosParaPendenciasPerfil["assinatura"],
  agora: Date,
): boolean {
  if (!assinatura) return false;
  if (assinatura.estado === "ATIVA") {
    if (assinatura.fimPeriodoAtual) {
      return assinatura.fimPeriodoAtual > agora;
    }
    return !assinatura.mercadoPagoPreapprovalId;
  }

  if (assinatura.estado === "TESTE_ATIVO") {
    return assinatura.fimTeste > agora;
  }

  if (assinatura.estado === "CANCELAMENTO_AGENDADO") {
    return Boolean(
      assinatura.fimPeriodoAtual && assinatura.fimPeriodoAtual > agora,
    );
  }

  return false;
}

export function calcularPendenciasPerfil(
  dados: DadosParaPendenciasPerfil,
): PendenciaPerfil[] {
  const pendencias: PendenciaPerfil[] = [];

  if (!dados.nomePublico.trim()) pendencias.push("NOME_PUBLICO");
  if (!dados.categoria || !ehCategoriaNegocioPermitida(dados.categoria)) pendencias.push("CATEGORIA");
  if (!dados.telefoneWhatsapp.trim()) pendencias.push("WHATSAPP");
  if (!dados.cidade.trim()) pendencias.push("CIDADE");
  if (!/^[A-Z]{2}$/.test(dados.estado)) pendencias.push("ESTADO");
  if (
    dados.possuiServicoComAntecipacao &&
    !dados.instrucoesCobrancaExterna?.trim()
  ) {
    pendencias.push("INSTRUCOES_COBRANCA");
  }
  if (!dados.possuiServicoAtivo) pendencias.push("SERVICO_ATIVO");
  if (!dados.possuiJanelaAtendimento) {
    pendencias.push("JANELA_ATENDIMENTO");
  }
  if (!assinaturaPermiteReservas(dados.assinatura, dados.agora)) {
    pendencias.push("ASSINATURA");
  }

  return pendencias;
}
