import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { obterMinhaAssinaturaAction } from "@/modulos/assinaturas/acoes";
import { listarMinhaEquipeAction } from "@/modulos/equipe/acoes";
import { GerenciadorEquipe } from "@/modulos/equipe/componentes/gerenciador-equipe";
import { obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";
import { listarMeusServicosAction } from "@/modulos/servicos/acoes";

export const dynamic = "force-dynamic";

export default async function PaginaEquipe() {
  await auth.protect();
  const perfil = await obterMeuPerfilProfissionalAction();
  const inicial = resolverContextoPainel({ perfil });
  const cabecalho = (
    <CabecalhoPagina
      titulo="Equipe"
      descricao="Cadastre seus profissionais, os serviços que atendem e seus horários."
    />
  );
  if (inicial.estado === "ERRO")
    return (
      <>
        {cabecalho}
        <ErroConteudo erro={inicial.erro} />
      </>
    );
  if (inicial.estado === "SEM_PERFIL")
    return (
      <>
        {cabecalho}
        <Alert>
          <AlertTitle>Crie seu perfil profissional primeiro</AlertTitle>
          <AlertDescription>
            Depois, cadastre quem atende no estabelecimento.{" "}
            <Link href="/painel/perfil" className="underline">
              Criar perfil
            </Link>
          </AlertDescription>
        </Alert>
      </>
    );
  const [equipe, servicos, assinatura] = await Promise.all([
    listarMinhaEquipeAction(),
    listarMeusServicosAction(),
    obterMinhaAssinaturaAction(),
  ]);
  const contexto = resolverContextoPainel({ perfil, assinatura });
  if (contexto.estado === "ERRO")
    return (
      <>
        {cabecalho}
        <ErroConteudo erro={contexto.erro} />
      </>
    );
  if (contexto.estado !== "PRONTO") return null;
  if (!equipe.sucesso)
    return (
      <>
        {cabecalho}
        <ErroConteudo erro={equipe.erro} />
      </>
    );
  if (!servicos.sucesso)
    return (
      <>
        {cabecalho}
        <ErroConteudo erro={servicos.erro} />
      </>
    );
  return (
    <>
      {cabecalho}
      {contexto.somenteLeitura ? (
        <Alert className="mb-5" variant="warning">
          <AlertTitle>Somente leitura</AlertTitle>
          <AlertDescription>
            Regularize o plano para alterar sua equipe.{" "}
            <Link href="/painel/assinatura" className="underline">
              Ver meu plano
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}
      <GerenciadorEquipe
        iniciais={equipe.dados}
        servicos={servicos.dados}
        somenteLeitura={contexto.somenteLeitura}
        fusoHorario={contexto.perfil.fusoHorario}
      />
    </>
  );
}
