import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { alocarProfissional, incrementarLimite, localizar, registrarPerfil, registrarReserva, removerPerfilDoRegistro, type PerfilCatalogo } from "@/compartilhado/registro-bancos";
import { contextoBanco, executarNoBanco, urlBancoAtual } from "@/compartilhado/contexto-banco";
import { buscarDiretorioDoRegistro } from "@/modulos/perfis/diretorio-registro";

const bancos=[{id:"principal",url:"postgresql://principal.invalid/db"},{id:"secundario",url:"postgresql://secundario.invalid/db"}];
function perfil(id:string,usuario:string,slug:string):PerfilCatalogo {
  return {id,clerkUsuarioId:usuario,slug,nomePublico:slug,categoria:"BARBEARIA",biografia:null,fotoUrl:null,telefoneWhatsapp:"5579000000000",cidade:"Lagarto",estado:"SE",instrucoesCobrancaExterna:null,atualizadoEm:new Date(),servicos:[],janelasAtendimento:[],assinatura:null,integracaoWhatsApp:null,mediaAvaliacoes:null,quantidadeAvaliacoes:0};
}

describe("registro e contexto dos bancos",()=>{
  let pasta:string;
  beforeEach(async()=>{
    pasta=await mkdtemp(join(tmpdir(),"agendaja-shards-"));
    vi.stubEnv("DATABASE_URL",bancos[0].url);
    vi.stubEnv("DATABASE_SHARDS_JSON",JSON.stringify(bancos));
    vi.stubEnv("SHARD_REGISTRY_PATH",join(pasta,"registro.sqlite"));
  });
  afterEach(async()=>{vi.unstubAllEnvs();await rm(pasta,{recursive:true,force:true});});

  it("distribui novos profissionais e mantém o destino ao adicionar outro banco",()=>{
    expect(alocarProfissional("a","perfil-a").bancoId).toBe("principal");
    expect(alocarProfissional("b","perfil-b").bancoId).toBe("secundario");
    vi.stubEnv("DATABASE_SHARDS_JSON",JSON.stringify([...bancos,{id:"terceiro",url:"postgresql://terceiro.invalid/db"}]));
    expect(alocarProfissional("a","perfil-a").bancoId).toBe("principal");
    expect(alocarProfissional("c","perfil-c").bancoId).toBe("terceiro");
    expect(()=>alocarProfissional("d","perfil-a")).toThrow("endereço de perfil");
  });

  it("localiza uma reserva no banco do profissional e remove suas rotas na exclusão",()=>{
    alocarProfissional("a","perfil-a");
    alocarProfissional("b","perfil-b");
    registrarPerfil("secundario",perfil("perfil-b-id","b","perfil-b"));
    registrarReserva("secundario",{id:"reserva-b",tokenPublico:"token-b",perfilProfissionalId:"perfil-b-id",clienteClerkUsuarioId:"cliente"});
    expect(localizar("token","token-b")?.bancoId).toBe("secundario");
    expect(()=>registrarReserva("principal",{id:"invalida",tokenPublico:"token-invalido",perfilProfissionalId:"perfil-b-id",clienteClerkUsuarioId:null})).toThrow();
    removerPerfilDoRegistro("perfil-b-id");
    expect(localizar("token","token-b")).toBeNull();
  });

  it("isola o banco de requisições concorrentes depois de aguardar tarefas",async()=>{
    const resultados=await Promise.all(bancos.map(b=>executarNoBanco(b.id,async()=>{
      await new Promise(resolve=>setTimeout(resolve,b.id==="principal"?5:1));
      return {id:contextoBanco()?.bancoId,url:urlBancoAtual()};
    })));
    expect(resultados).toEqual(bancos.map(b=>({id:b.id,url:b.url})));
    expect(contextoBanco()).toBeUndefined();
  });

  it("compartilha o contador de proteção entre os bancos",async()=>{
    const incrementar=()=>Promise.resolve(incrementarLimite("CRIAR_RESERVA","origem-hash",1000,2000,1000));
    expect(await executarNoBanco("principal",incrementar)).toBe(1);
    expect(await executarNoBanco("secundario",incrementar)).toBe(2);
  });

  it("preserva no diretorio a assinatura ativa sem referencia externa",()=>{
    const registro=perfil("perfil-publico","dono-publico","perfil-publico");
    registro.servicos=[{regraCobranca:"PRESENCIAL"}];
    registro.janelasAtendimento=[{id:"janela"}];
    registro.assinatura={estado:"ATIVA",fimTeste:new Date("2020-01-01"),fimPeriodoAtual:new Date("2020-01-01"),mercadoPagoPreapprovalId:null};
    registrarPerfil("principal",registro);
    const consulta={categoria:null,cidade:null,busca:null,paginacao:{pagina:1,itensPorPagina:10}};
    expect(buscarDiretorioDoRegistro(consulta).totalItens).toBe(1);
    registro.assinatura.mercadoPagoPreapprovalId="referencia-externa";
    registrarPerfil("principal",registro);
    expect(buscarDiretorioDoRegistro(consulta).totalItens).toBe(0);
  });
});
