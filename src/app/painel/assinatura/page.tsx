import { AlertTriangleIcon, BadgeCheckIcon } from "lucide-react";
import Link from "next/link";

import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { obterMinhaAssinaturaAction } from "@/modulos/assinaturas/acoes";
import { PainelAssinatura } from "@/modulos/assinaturas/componentes/painel-assinatura";
import { integracaoMercadoPagoConfigurada } from "@/modulos/assinaturas/configuracao-precos";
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
          descricao="Veja seu acesso, as datas do plano e as opções de pagamento."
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
          descricao="Veja seu acesso, as datas do plano e as opções de pagamento."
        />
        <Alert>
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Crie seu perfil profissional primeiro</AlertTitle>
          <AlertDescription>
            Seu período de teste grátis de 14 dias começará assim que você
            salvar seu perfil profissional.{" "}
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
          descricao="Veja seu acesso, as datas do plano e as opções de pagamento."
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
        descricao="Veja seu acesso, as datas do plano e as opções de pagamento."
      />
      {resultadoCheckout === "sucesso" ? (
        contexto.assinatura?.estado === "ATIVA" ? (
          <Alert className="mb-6 border-emerald-500/30 bg-emerald-500/10 text-foreground">
            <BadgeCheckIcon className="size-4 text-emerald-600" />
            <AlertTitle className="text-emerald-700 dark:text-emerald-400 font-semibold">
              Pagamento confirmado com sucesso!
            </AlertTitle>
            <AlertDescription className="text-muted-foreground">
              Sua assinatura foi ativada e seus agendamentos estão liberados.
            </AlertDescription>
          </Alert>
        ) : (
          <Alert className="mb-6">
            <AlertTitle>Pagamento em processamento</AlertTitle>
            <AlertDescription>
              O Mercado Pago concluiu o checkout. A ativação aparecerá assim que a
              confirmação segura for recebida.
            </AlertDescription>
          </Alert>
        )
      ) : null}
      {resultadoCheckout === "cancelado" ? (
        <Alert className="mb-6">
          <AlertTitle>Checkout cancelado</AlertTitle>
          <AlertDescription>
            Nenhuma alteração foi feita na sua assinatura.
          </AlertDescription>
        </Alert>
      ) : null}
      <PainelAssinatura assinatura={contexto.assinatura!} ofertaNovaAtiva={integracaoMercadoPagoConfigurada()} />
    </>
  );
}
