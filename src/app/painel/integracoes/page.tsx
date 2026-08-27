import { AlertTriangleIcon } from "lucide-react";
import Link from "next/link";

import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { obterMinhaAssinaturaAction } from "@/modulos/assinaturas/acoes";
import { GerenciarIntegracoes } from "@/modulos/integracoes/componentes/gerenciar-integracoes";
import { obterStatusWhatsAppAction } from "@/modulos/integracoes/whatsapp/acoes";
import { obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";
import { auth } from "@clerk/nextjs/server";

export const dynamic = "force-dynamic";

export default async function PaginaIntegracoes() {
  await auth.protect();
  const perfilRes = await obterMeuPerfilProfissionalAction();
  const contextoInicial = resolverContextoPainel({ perfil: perfilRes });

  if (contextoInicial.estado === "ERRO") {
    return <ErroConteudo erro={contextoInicial.erro} />;
  }

  if (contextoInicial.estado === "SEM_PERFIL") {
    return (
      <Alert>
        <AlertTriangleIcon aria-hidden="true" />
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

  const [assinatura, statusWhatsApp] = await Promise.all([
    obterMinhaAssinaturaAction(),
    obterStatusWhatsAppAction(),
  ]);
  const contexto = resolverContextoPainel({
    perfil: perfilRes,
    assinatura,
  });
  if (contexto.estado === "ERRO") {
    return <ErroConteudo erro={contexto.erro} />;
  }
  if (!statusWhatsApp.sucesso) {
    return <ErroConteudo erro={statusWhatsApp.erro} />;
  }
  if (contexto.estado !== "PRONTO") return null;

  return (
    <>
      <CabecalhoPagina
        titulo="Integrações"
        descricao="Consulte configurações opcionais de contato e serviços externos."
      />
      {contexto.somenteLeitura ? (
        <Alert className="mb-5" variant="destructive">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Integrações em modo somente leitura</AlertTitle>
          <AlertDescription>Regularize o plano para alterar configurações.</AlertDescription>
        </Alert>
      ) : null}
      <fieldset disabled={contexto.somenteLeitura}>
        <GerenciarIntegracoes
          statusInicial={statusWhatsApp.dados}
        />
      </fieldset>
    </>
  );
}
