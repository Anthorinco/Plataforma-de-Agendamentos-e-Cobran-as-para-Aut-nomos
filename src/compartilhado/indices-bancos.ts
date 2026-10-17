import { bancosConfigurados, variosBancos } from "@/compartilhado/config-bancos";
import type { ContextoBanco } from "@/compartilhado/contexto-banco";
import { obterPrismaDoBanco } from "@/compartilhado/prisma";
import { bancoSincronizado, concluirPendente, copiarRegistro, limparPendenciasAntigas, marcarSincronizado, perfisDoRegistro, registrarPerfil, registrarReserva, removerPerfilDoRegistro, removerReservaDoRegistro } from "@/compartilhado/registro-bancos";

const inclusaoCatalogo = {
  servicos:{where:{ativo:true},select:{regraCobranca:true}},
  janelasAtendimento:{select:{id:true}},
  assinatura:{select:{estado:true,fimTeste:true,fimPeriodoAtual:true,mercadoPagoPreapprovalId:true}},
  integracaoWhatsApp:{select:{nomeInstancia:true}},
  avaliacoes:{select:{id:true,nota:true}},
} as const;

async function sincronizarPerfil(bancoId:string,id:string) {
  const perfil=await obterPrismaDoBanco(bancoId).perfilProfissional.findUnique({where:{id},include:inclusaoCatalogo});
  if(!perfil){removerPerfilDoRegistro(id);return;}
  registrarPerfil(bancoId,{
    ...perfil,
    quantidadeAvaliacoes:perfil.avaliacoes.length,
    avaliacaoIds:perfil.avaliacoes.map(a=>a.id),
    mediaAvaliacoes:perfil.avaliacoes.length?perfil.avaliacoes.reduce((s,a)=>s+a.nota,0)/perfil.avaliacoes.length:null,
  });
}

async function sincronizarReserva(bancoId:string,id:string) {
  const reserva=await obterPrismaDoBanco(bancoId).reserva.findUnique({where:{id},select:{id:true,tokenPublico:true,perfilProfissionalId:true,clienteClerkUsuarioId:true}});
  if(reserva)registrarReserva(bancoId,reserva);else removerReservaDoRegistro(id);
}

export async function sincronizarAlteracoes(ctx:ContextoBanco):Promise<void> {
  for(const id of ctx.perfis)await sincronizarPerfil(ctx.bancoId,id);
  for(const id of ctx.reservas)await sincronizarReserva(ctx.bancoId,id);
  // Operações só com contagens podem não devolver IDs; a varredura do cron recupera o índice.
  if(ctx.perfis.size||ctx.reservas.size)concluirPendente(ctx.operacaoId);
}

export async function sincronizarBancoCompleto(bancoId:string):Promise<void> {
  const inicio=Date.now();
  const anteriores=perfisDoRegistro(bancoId);
  const prisma=obterPrismaDoBanco(bancoId);
  const perfis=await prisma.perfilProfissional.findMany({select:{id:true}});
  for(const perfil of perfis)await sincronizarPerfil(bancoId,perfil.id);
  for(const antigo of anteriores)if(!perfis.some(p=>p.id===antigo.perfil_id))await sincronizarPerfil(bancoId,antigo.perfil_id);
  const reservas=await prisma.reserva.findMany({select:{id:true,tokenPublico:true,perfilProfissionalId:true,clienteClerkUsuarioId:true}});
  for(const reserva of reservas)registrarReserva(bancoId,reserva);
  limparPendenciasAntigas(bancoId,inicio-2*60_000);
  marcarSincronizado(bancoId,inicio);
}

let inicializando:Promise<void>|undefined;
export async function garantirIndicesIniciais():Promise<void> {
  if(!variosBancos())return;
  const faltando=bancosConfigurados().filter(b=>!bancoSincronizado(b.id));
  if(!faltando.length)return;
  inicializando??=(async()=>{for(const banco of faltando)await sincronizarBancoCompleto(banco.id);await copiarRegistro();})();
  try{await inicializando;}finally{inicializando=undefined;}
}
