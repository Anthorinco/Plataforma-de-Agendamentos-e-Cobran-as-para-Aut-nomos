import { AlertTriangleIcon } from "lucide-react";
import Link from "next/link";

import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { obterMinhaAssinaturaAction } from "@/modulos/assinaturas/acoes";
import { obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";
import { listarMeusServicosAction } from "@/modulos/servicos/acoes";
import { GerenciadorServicos } from "@/modulos/servicos/componentes/gerenciador-servicos";
import { auth } from "@clerk/nextjs/server";

export const dynamic = "force-dynamic";

export default async function PaginaServicos() {
  await auth.protect();
  const perfil = await obterMeuPerfilProfissionalAction();
  const contextoInicial = resolverContextoPainel({ perfil });

  if (contextoInicial.estado === "ERRO") {
    return (
      <>
        <CabecalhoPagina titulo="Serviços" descricao="Cadastre o que você oferece, com preço, duração, local e forma de cobrança." />
        <ErroConteudo erro={contextoInicial.erro} />
      </>
    );
  }

  if (contextoInicial.estado === "SEM_PERFIL") {
    return (
      <>
        <CabecalhoPagina titulo="Serviços" descricao="Cadastre o que você oferece, com preço, duração, local e forma de cobrança." />
        <Alert>
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Crie seu perfil profissional primeiro</AlertTitle>
          <AlertDescription>
            Para cadastrar serviços e valores, conclua primeiro os dados básicos do seu perfil.{" "}
            <Link className="font-semibold underline" href="/painel/perfil">
              Criar perfil agora
            </Link>
          </AlertDescription>
        </Alert>
      </>
    );
  }

  const [servicos, assinatura] = await Promise.all([listarMeusServicosAction(), obterMinhaAssinaturaAction()]);
  const contexto = resolverContextoPainel({ perfil, assinatura });
  if (contexto.estado === "ERRO") {
    return (
      <>
        <CabecalhoPagina titulo="Serviços" descricao="Cadastre o que você oferece, por quanto tempo e como será cobrado." />
        <ErroConteudo erro={contexto.erro} />
      </>
    );
  }
  if (contexto.estado !== "PRONTO") return null;

  const somenteLeitura = contexto.somenteLeitura;
  return (
    <>
      <CabecalhoPagina titulo="Serviços" descricao="Cadastre o que você oferece, com preço, duração, local e forma de cobrança." />
      {somenteLeitura ? (
        <Alert className="mb-5" variant="warning">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Somente leitura</AlertTitle>
          <AlertDescription>Regularize o plano para alterar serviços. <Link href="/painel/assinatura" className="font-semibold underline">Ver meu plano</Link></AlertDescription>
        </Alert>
      ) : null}
      {servicos.sucesso ? <GerenciadorServicos iniciais={servicos.dados} somenteLeitura={somenteLeitura} /> : <ErroConteudo erro={servicos.erro} />}
    </>
  );
}
