import { obterClerkUsuarioIdOpcional } from "@/compartilhado/autenticacao";
import { bancosConfigurados, variosBancos } from "@/compartilhado/config-bancos";
import { contextoBanco, executarNoBanco } from "@/compartilhado/contexto-banco";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { garantirIndicesIniciais } from "@/compartilhado/indices-bancos";
import { alocarProfissional, liberarSlugSemGravacao, localizar, type LocalizacaoPerfil, type TipoRota } from "@/compartilhado/registro-bancos";

export async function executarPorRota<T>(tipo:TipoRota,valor:string,operacao:()=>Promise<T>):Promise<T>{
  if(!variosBancos())return operacao();
  await garantirIndicesIniciais();
  const local=localizar(tipo,valor);
  if(!local)throw new ErroAplicacao("NAO_ENCONTRADO","O registro solicitado não foi encontrado.");
  return executarNoBanco(local.bancoId,operacao,local.perfilId);
}

export async function executarAcaoNoBanco<T>(dados:unknown,operacao:()=>Promise<T>,novoPerfil=false):Promise<T>{
  if(!variosBancos()||(contextoBanco()&&!novoPerfil))return operacao();
  await garantirIndicesIniciais();
  const entrada=(dados&&typeof dados==="object"?dados:{}) as Record<string,unknown>;
  const usuario=await obterClerkUsuarioIdOpcional();
  let local:LocalizacaoPerfil|null=null;
  if(novoPerfil){
    if(!usuario)throw new ErroAplicacao("NAO_AUTENTICADO","Entre para continuar.");
    local=alocarProfissional(usuario,String(entrada.slug));
  } else {
    for(const [campo,tipo] of [["perfilSlug","slug"],["slug","slug"],["tokenReserva","token"],["perfilProfissionalId","perfil"],["reservaId","reserva"],["avaliacaoId","avaliacao"]] as const){
      if(typeof entrada[campo]==="string"){
        local=localizar(tipo,entrada[campo] as string);
        if(local)break;
      }
    }
    local??=usuario?localizar("usuario",usuario):null;
  }
  return executarNoBanco(local?.bancoId??bancosConfigurados()[0].id,async()=>{
    try{return await operacao();}
    catch(erro){
      if(novoPerfil&&usuario&&!contextoBanco()?.alterado)liberarSlugSemGravacao(usuario,String(entrada.slug));
      throw erro;
    }
  },local?.perfilId);
}
