import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

const sessao=vi.hoisted(()=>({id:""}));
vi.mock("@/compartilhado/autenticacao",()=>({
  obterClerkUsuarioIdOpcional:async()=>sessao.id,
  exigirUsuarioAutenticado:async()=>({clerkUsuarioId:sessao.id,fotoUrl:null}),
}));
vi.mock("next/cache",()=>({revalidatePath:()=>{}}));

import { salvarPerfilProfissionalAction, obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";
import { obterPrismaDoBanco } from "@/compartilhado/prisma";
import { executarNoBanco } from "@/compartilhado/contexto-banco";
import { executarPorRota } from "@/compartilhado/roteamento-bancos";
import { localizar } from "@/compartilhado/registro-bancos";
import { excluirPerfilProfissionalPorClerkId } from "@/modulos/perfis/excluir-perfil";
import { cicloReserva } from "@/modulos/agenda/ciclo-reserva";

// Autenticação simulada; persistência e roteamento reais, com rascunho descartado no secundário.
describe.skipIf(process.env.AGENDAJA_VALIDAR_SHARDS!=="true")("fluxo real de novo profissional no secundario",()=>{
  afterAll(async()=>{await Promise.all(["principal","secundario"].map(id=>obterPrismaDoBanco(id).$disconnect()));});
  it("salva, consulta e remove o perfil/reserva sem gravar no banco principal",async()=>{
    if(!process.env.SHARD_REGISTRY_PATH?.includes("validacao"))throw new Error("Use um registro de validacao isolado.");
    const nonce=randomUUID();
    sessao.id=`user_validacao_${nonce}`;
    const banco=obterPrismaDoBanco("secundario");
    let perfilId:string|undefined;
    try{
      const criado=await salvarPerfilProfissionalAction({slug:`validacao-${nonce}`,nomePublico:"Validacao descartavel",categoria:"BARBEARIA",biografia:null,corDestaque:null,telefoneWhatsapp:"5579999999999",instagram:null,enderecoCompleto:null,instrucoesCobrancaExterna:null,cidade:"Lagarto",estado:"SE",fusoHorario:"America/Maceio",antecedenciaMinimaMinutos:30,janelaAgendamentoDias:60});
      expect(criado.sucesso).toBe(true);
      if(!criado.sucesso)throw new Error(criado.erro.mensagem);
      perfilId=criado.dados.id;
      expect(localizar("usuario",sessao.id)?.bancoId).toBe("secundario");
      expect(await obterPrismaDoBanco("principal").perfilProfissional.findUnique({where:{id:perfilId},select:{id:true}})).toBeNull();
      expect((await obterMeuPerfilProfissionalAction()).sucesso).toBe(true);
      const reserva=await executarNoBanco("secundario",()=>banco.reserva.create({data:{perfilProfissionalId:perfilId!,clienteNome:"Validacao descartavel",clienteEmail:"smoke@example.invalid",clienteTelefoneWhatsapp:"5579000000000",estado:"AGUARDANDO_CONFIRMACAO",inicio:new Date("2098-01-01T12:00:00Z"),fim:new Date("2098-01-01T12:30:00Z"),precoTotalCentavos:1000,valorAntecipadoCentavos:0}}),perfilId);
      expect(localizar("token",reserva.tokenPublico)?.bancoId).toBe("secundario");
      const consultada=await executarPorRota("token",reserva.tokenPublico,()=>cicloReserva.obterPorToken(reserva.tokenPublico,"CLIENTE"));
      expect(consultada.id).toBe(reserva.id);
    }finally{
      await executarNoBanco("secundario",()=>excluirPerfilProfissionalPorClerkId(sessao.id),perfilId);
    }
    if(perfilId)expect(await banco.perfilProfissional.findUnique({where:{id:perfilId},select:{id:true}})).toBeNull();
    expect(localizar("usuario",sessao.id)).toBeNull();
  },40_000);
});
