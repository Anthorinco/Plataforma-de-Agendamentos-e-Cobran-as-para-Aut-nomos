import type {
  ErroActionDTO,
  ResultadoAction,
} from "@/compartilhado/contratos-action";
import type { AssinaturaDTO } from "@/modulos/assinaturas/contratos";
import type { PerfilProfissionalDTO } from "@/modulos/perfis/contratos";

export type ContextoPainel =
  | Readonly<{
      estado: "ERRO";
      origem: "PERFIL" | "ASSINATURA";
      erro: ErroActionDTO;
    }>
  | Readonly<{ estado: "SEM_PERFIL" }>
  | Readonly<{
      estado: "PRONTO";
      perfil: PerfilProfissionalDTO;
      assinatura: AssinaturaDTO | null;
      somenteLeitura: boolean;
    }>;

type ResolverContextoPainelInput = Readonly<{
  perfil: ResultadoAction<PerfilProfissionalDTO | null>;
  assinatura?: ResultadoAction<AssinaturaDTO>;
}>;

export function resolverContextoPainel({
  perfil,
  assinatura,
}: ResolverContextoPainelInput): ContextoPainel {
  if (!perfil.sucesso) {
    return { estado: "ERRO", origem: "PERFIL", erro: perfil.erro };
  }

  if (!perfil.dados) {
    return { estado: "SEM_PERFIL" };
  }

  if (assinatura && !assinatura.sucesso) {
    return {
      estado: "ERRO",
      origem: "ASSINATURA",
      erro: assinatura.erro,
    };
  }

  return {
    estado: "PRONTO",
    perfil: perfil.dados,
    assinatura: assinatura?.sucesso ? assinatura.dados : null,
    somenteLeitura: assinatura?.sucesso
      ? assinatura.dados.somenteLeitura
      : false,
  };
}
