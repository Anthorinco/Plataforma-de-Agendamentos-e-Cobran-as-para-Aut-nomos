import { AlertTriangleIcon } from "lucide-react";
import Link from "next/link";

import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { obterMinhaAssinaturaAction } from "@/modulos/assinaturas/acoes";
import { GerenciarIntegracoes } from "@/modulos/integracoes/componentes/gerenciar-integracoes";
import { obterStatusGoogleAgendaAction } from "@/modulos/integracoes/google/acoes";
import { obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";

export const dynamic = "force-dynamic";

export default async function PaginaIntegracoes() {
  const perfilRes = await obterMeuPerfilProfissionalAction();
  const contextoInicial = resolverContextoPainel({ perfil: perfilRes });

  if (contextoInicial.estado === "ERRO") {
    return <ErroConteudo erro={contextoInicial.erro} />;
  }

  if (contextoInicial.estado === "SEM_PERFIL") {
    return (
      <Alert>
        <AlertTriangleIcon />
        <AlertTitle>Crie seu perfil profissional primeiro</AlertTitle>
        <AlertDescription>
          As configurações opcionais ficam disponíveis depois do cadastro inicial.{" "}
          <Link className="font-semibold underline" href="/painel/perfil">
            Criar perfil agora
          </Link>
        </AlertDescription>
      </Alert>
    );
  }

  const [assinatura, statusGoogleRes] = await Promise.all([
    obterMinhaAssinaturaAction(),
    obterStatusGoogleAgendaAction(),
  ]);
  const contexto = resolverContextoPainel({
    perfil: perfilRes,
    assinatura,
  });
  if (contexto.estado === "ERRO") {
    return <ErroConteudo erro={contexto.erro} />;
  }
  if (contexto.estado !== "PRONTO") return null;

  if (!statusGoogleRes.sucesso) {
    return <ErroConteudo erro={statusGoogleRes.erro} />;
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Integrações"
        descricao="Configure o bot do WhatsApp para automatizar o atendimento e confirmação de horários dos seus clientes."
      />
      {contexto.somenteLeitura ? (
        <Alert className="mb-5" variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>Integrações em modo somente leitura</AlertTitle>
          <AlertDescription>Regularize o plano para alterar configurações.</AlertDescription>
        </Alert>
      ) : null}
      <fieldset disabled={contexto.somenteLeitura}>
        <GerenciarIntegracoes
          statusGoogle={statusGoogleRes.dados}
          telefoneProfissional={contexto.perfil.telefoneWhatsapp}
          nomeProfissional={contexto.perfil.nomePublico}
          exibirGoogle={false}
        />
      </fieldset>
    </>
  );
}
