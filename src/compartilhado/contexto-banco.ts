import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

import { bancosConfigurados, variosBancos } from "@/compartilhado/config-bancos";
import { marcarPendente } from "@/compartilhado/registro-bancos";

export type ContextoBanco = { bancoId:string; perfilId?:string|null; operacaoId:string; perfis:Set<string>; reservas:Set<string>; alterado:boolean };
const contexto = new AsyncLocalStorage<ContextoBanco>();
export function contextoBanco():ContextoBanco|undefined { return contexto.getStore(); }
export function urlBancoAtual():string|undefined {
  const id=contextoBanco()?.bancoId;
  return id ? bancosConfigurados().find(b=>b.id===id)?.url : process.env.DATABASE_URL;
}

export async function executarNoBanco<T>(bancoId:string,operacao:()=>Promise<T>,perfilId?:string|null):Promise<T> {
  if (!variosBancos()) return operacao();
  if (!bancosConfigurados().some(b=>b.id===bancoId)) throw new Error("Banco nao configurado.");
  const anterior=contextoBanco();
  if (anterior?.bancoId===bancoId) return operacao();
  const atual:ContextoBanco={bancoId,perfilId,operacaoId:randomUUID(),perfis:new Set(),reservas:new Set(),alterado:false};
  return contexto.run(atual,async()=>{
    try { return await operacao(); }
    finally {
      if (atual.alterado) {
        const {sincronizarAlteracoes}=await import("@/compartilhado/indices-bancos");
        await sincronizarAlteracoes(atual);
      }
    }
  });
}

export function antesDeAlterarIndice():void {
  if (!variosBancos()) return;
  const ctx=contextoBanco();
  if (!ctx) throw new Error("Gravacao sem contexto de banco.");
  marcarPendente(ctx.operacaoId,ctx.bancoId);
  ctx.alterado=true;
  if(ctx.perfilId)ctx.perfis.add(ctx.perfilId);
}

export function registrarAlteracao(modelo:string,args:unknown,resultado:unknown):void {
  const ctx=contextoBanco(); if(!ctx)return;
  const entrada=args as {where?:{id?:string|{in?:string[]}};data?:{perfilProfissionalId?:string}};
  if(entrada.data?.perfilProfissionalId)ctx.perfis.add(entrada.data.perfilProfissionalId);
  const valores=Array.isArray(resultado)?resultado:[resultado];
  for(const item of valores){
    if(!item||typeof item!=="object")continue;
    if(typeof item.perfilProfissionalId==="string")ctx.perfis.add(item.perfilProfissionalId);
    if(typeof item.id==="string"){
      if(modelo==="PerfilProfissional")ctx.perfis.add(item.id);
      if(modelo==="Reserva")ctx.reservas.add(item.id);
    }
  }
  const ids=typeof entrada.where?.id==="string"?[entrada.where.id]:entrada.where?.id?.in??[];
  for(const id of ids){if(modelo==="Reserva")ctx.reservas.add(id);if(modelo==="PerfilProfissional")ctx.perfis.add(id);}
}
