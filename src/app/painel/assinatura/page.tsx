import { AlertTriangleIcon } from "lucide-react";
import Link from "next/link";

import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { obterMinhaAssinaturaAction } from "@/modulos/assinaturas/acoes";
import { PainelAssinatura } from "@/modulos/assinaturas/componentes/painel-assinatura";
import { obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";
import { auth } from "@clerk/nextjs/server";

export const dynamic = "force-dynamic";

type PaginaAssinaturaProps = Readonly<{
  searchParams: Promise<{ resultado?: string | string[] }>;
}>;

export default async function PaginaAssinatura({
  searchParams,
}: PaginaAssinaturaProps) {
  await auth.protect();
  const parametros = await searchParams;
  const resultadoCheckout = Array.isArray(parametros.resultado)
    ? parametros.resultado[0]
    : parametros.resultado;
  const perfil = await obterMeuPerfilProfissionalAction();
  const contextoInicial = resolverContextoPainel({ perfil });

  if (contextoInicial.estado === "ERRO") {
    return (
      <>
        <CabecalhoPagina
          titulo="Plano"
          descricao="Acompanhe o acesso ao painel e abra o checkout ou portal de cobrança."
        />
        <ErroConteudo erro={contextoInicial.erro} />
      </>
    );
  }

  if (contextoInicial.estado === "SEM_PERFIL") {
    return (
      <>
        <CabecalhoPagina
          titulo="Plano"
          descricao="Acompanhe o acesso ao painel e abra o checkout ou portal de cobrança."
        />
        <Alert>
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Crie seu perfil profissional primeiro</AlertTitle>
          <AlertDescription>
            Seu período de teste grátis de 14 dias começará assim que você salvar seu perfil profissional.{" "}
            <Link className="font-semibold underline" href="/painel/perfil">
              Criar perfil agora
            </Link>
          </AlertDescription>
        </Alert>
      </>
    );
  }

  const resultado = await obterMinhaAssinaturaAction();
  const contexto = resolverContextoPainel({ perfil, assinatura: resultado });
  if (contexto.estado === "ERRO") {
    return (
      <>
        <CabecalhoPagina
          titulo="Plano"
          descricao="Acompanhe o acesso ao painel e abra o checkout ou portal de cobrança."
        />
        <ErroConteudo erro={contexto.erro} />
      </>
    );
  }
  if (contexto.estado !== "PRONTO") return null;

  return (
    <>
      <CabecalhoPagina
        titulo="Plano"
        descricao="Acompanhe o acesso ao painel e abra o checkout ou portal de cobrança."
      />
      {resultadoCheckout === "sucesso" ? (
        <Alert className="mb-6">
          <AlertTitle>Pagamento em processamento</AlertTitle>
          <AlertDescription>
            O Stripe concluiu o checkout. A ativação aparecerá assim que a confirmação segura for recebida.
          </AlertDescription>
        </Alert>
      ) : null}
      {resultadoCheckout === "cancelado" ? (
        <Alert className="mb-6">
          <AlertTitle>Checkout cancelado</AlertTitle>
          <AlertDescription>
            Nenhuma alteração foi feita na sua assinatura.
          </AlertDescription>
        </Alert>
      ) : null}
      <PainelAssinatura assinatura={contexto.assinatura!} />
    </>
  );
}
