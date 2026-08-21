import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { obterMinhaAssinaturaAction } from "@/modulos/assinaturas/acoes";
import { obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";
import { FormularioPerfil } from "@/modulos/perfis/componentes/formulario-perfil";

export const dynamic = "force-dynamic";

export default async function PaginaPerfil() {
  const perfil = await obterMeuPerfilProfissionalAction();
  const contextoInicial = resolverContextoPainel({ perfil });

  if (contextoInicial.estado === "ERRO") {
    return (
      <>
        <CabecalhoPagina titulo="Perfil" descricao="Configure como seu trabalho aparece e como sua agenda funciona." />
        <ErroConteudo erro={contextoInicial.erro} />
      </>
    );
  }

  if (contextoInicial.estado === "SEM_PERFIL") {
    return (
      <>
        <CabecalhoPagina titulo="Perfil" descricao="Configure como seu trabalho aparece e como sua agenda funciona." />
        <FormularioPerfil perfil={null} />
      </>
    );
  }

  const assinatura = await obterMinhaAssinaturaAction();
  const contexto = resolverContextoPainel({ perfil, assinatura });
  if (contexto.estado === "ERRO") {
    return (
      <>
        <CabecalhoPagina titulo="Perfil" descricao="Configure como seu trabalho aparece e como sua agenda funciona." />
        <ErroConteudo erro={contexto.erro} />
      </>
    );
  }
  if (contexto.estado !== "PRONTO") return null;

  return (
    <>
      <CabecalhoPagina titulo="Perfil" descricao="Configure como seu trabalho aparece e como sua agenda funciona." />
      {contexto.somenteLeitura ? (
        <Alert className="mb-5" variant="destructive">
          <AlertTitle>Perfil em modo somente leitura</AlertTitle>
          <AlertDescription>
            Regularize o plano para alterar os dados. Você ainda pode consultar todas as informações.
          </AlertDescription>
        </Alert>
      ) : null}
      <fieldset disabled={contexto.somenteLeitura}>
        <FormularioPerfil perfil={contexto.perfil} />
      </fieldset>
    </>
  );
}
