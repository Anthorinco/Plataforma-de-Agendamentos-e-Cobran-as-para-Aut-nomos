import { listarCatalogo } from "@/compartilhado/registro-bancos";
import { assinaturaPermiteReservas } from "@/modulos/perfis/regras";
import { perfilVisivelNoDiretorio } from "@/modulos/perfis/visibilidade";
import { CATEGORIAS_ANTIGAS_SALAO, CATEGORIAS_NEGOCIO_PERMITIDAS, normalizarCategoriaNegocio } from "@/modulos/perfis/categorias";
import type { BuscarDiretorioInput, PerfilDiretorioDTO } from "@/modulos/perfis/contratos";
import type { PaginaDTO } from "@/compartilhado/contratos-action";

export function buscarDiretorioDoRegistro(dados:BuscarDiretorioInput,agora=new Date()):PaginaDTO<PerfilDiretorioDTO>{
  const contem=(valor:string|null,busca:string)=>valor?.toLocaleLowerCase("pt-BR").includes(busca.toLocaleLowerCase("pt-BR"))??false;
  const perfis=listarCatalogo().filter(perfil=>{
    const assinatura=perfil.assinatura;
    const assinaturaValida=assinatura?.estado==="ATIVA"
      ? assinatura.mercadoPagoPreapprovalId===null || Boolean(assinatura.fimPeriodoAtual && assinatura.fimPeriodoAtual>agora)
      : assinaturaPermiteReservas(assinatura,agora);
    if(!perfilVisivelNoDiretorio(perfil)||!CATEGORIAS_NEGOCIO_PERMITIDAS.some(c=>c===perfil.categoria)||
      !perfil.servicos.length||!perfil.janelasAtendimento.length||!assinaturaValida)return false;
    if(perfil.servicos.some(s=>s.regraCobranca!=="PRESENCIAL")&&perfil.instrucoesCobrancaExterna===null)return false;
    if(dados.categoria){
      const categorias=dados.categoria==="SALAO_BELEZA"?["SALAO_BELEZA",...CATEGORIAS_ANTIGAS_SALAO]:[dados.categoria];
      if(!categorias.some(c=>c.toLowerCase()===perfil.categoria.toLowerCase()))return false;
    }
    if(dados.cidade&&!contem(perfil.cidade,dados.cidade))return false;
    if(dados.busca&&![perfil.nomePublico,perfil.cidade,perfil.categoria,perfil.biografia].some(v=>contem(v,dados.busca!)))return false;
    return true;
  }).sort((a,b)=>a.nomePublico.localeCompare(b.nomePublico,"pt-BR")||a.id.localeCompare(b.id));
  const inicio=(dados.paginacao.pagina-1)*dados.paginacao.itensPorPagina;
  return {
    itens:perfis.slice(inicio,inicio+dados.paginacao.itensPorPagina).map(perfil=>({
      slug:perfil.slug,nomePublico:perfil.nomePublico,categoria:normalizarCategoriaNegocio(perfil.categoria),fotoUrl:perfil.fotoUrl,
      cidade:perfil.cidade,estado:perfil.estado,mediaAvaliacoes:perfil.mediaAvaliacoes,quantidadeAvaliacoes:perfil.quantidadeAvaliacoes,
    })),
    pagina:dados.paginacao.pagina,itensPorPagina:dados.paginacao.itensPorPagina,totalItens:perfis.length,
    totalPaginas:Math.ceil(perfis.length/dados.paginacao.itensPorPagina),
  };
}
