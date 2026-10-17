import { chmodSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, backup } from "node:sqlite";

import { bancosConfigurados } from "@/compartilhado/config-bancos";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

export type LocalizacaoPerfil = { bancoId: string; perfilId: string | null; usuarioId: string };
export type TipoRota = "slug" | "perfil" | "usuario" | "reserva" | "token" | "instancia" | "assinaturaMP" | "avaliacao";
export type PerfilCatalogo = {
  id: string; clerkUsuarioId: string; slug: string; nomePublico: string; categoria: string;
  biografia: string | null; fotoUrl: string | null; telefoneWhatsapp: string; cidade: string; estado: string;
  instrucoesCobrancaExterna: string | null; atualizadoEm: Date;
  servicos: { regraCobranca: string }[]; janelasAtendimento: { id: string }[];
  assinatura: { estado: "TESTE_ATIVO" | "ATIVA" | "PAGAMENTO_ATRASADO" | "CANCELAMENTO_AGENDADO" | "INATIVA"; fimTeste: Date; fimPeriodoAtual: Date | null; mercadoPagoPreapprovalId: string | null } | null;
  integracaoWhatsApp: { nomeInstancia: string } | null;
  mediaAvaliacoes: number | null; quantidadeAvaliacoes: number;
  avaliacaoIds?: string[];
};
type LinhaLocalizacao = { banco_id: string; perfil_id: string | null; usuario_id: string };

const conexoes = new Map<string, DatabaseSync>();
export function abrirRegistro(): DatabaseSync {
  const caminho = process.env.SHARD_REGISTRY_PATH;
  if (!caminho) throw new Error("Registro de bancos indisponivel.");
  let db = conexoes.get(caminho);
  if (db) return db;
  if (caminho !== ":memory:") mkdirSync(dirname(caminho), { recursive: true, mode: 0o700 });
  db = new DatabaseSync(caminho, { timeout: 5000, allowExtension: false });
  if (caminho !== ":memory:") chmodSync(caminho, 0o600);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS perfis (
      usuario_id TEXT PRIMARY KEY, perfil_id TEXT UNIQUE, banco_id TEXT NOT NULL,
      atualizado_em TEXT NOT NULL DEFAULT '', catalogo TEXT
    );
    CREATE TABLE IF NOT EXISTS rotas (
      tipo TEXT NOT NULL, valor TEXT NOT NULL, banco_id TEXT NOT NULL,
      usuario_id TEXT NOT NULL, perfil_id TEXT, PRIMARY KEY(tipo,valor)
    );
    CREATE INDEX IF NOT EXISTS rotas_perfil_idx ON rotas(perfil_id);
    CREATE TABLE IF NOT EXISTS reservas (
      id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, banco_id TEXT NOT NULL,
      perfil_id TEXT NOT NULL, cliente_id TEXT
    );
    CREATE INDEX IF NOT EXISTS reservas_perfil_idx ON reservas(perfil_id);
    CREATE INDEX IF NOT EXISTS reservas_cliente_idx ON reservas(cliente_id,banco_id);
    CREATE TABLE IF NOT EXISTS bancos (id TEXT PRIMARY KEY, sincronizado_em INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS pendencias (id TEXT PRIMARY KEY, banco_id TEXT NOT NULL, criada_em INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS limites (
      acao TEXT NOT NULL, origem TEXT NOT NULL, janela INTEGER NOT NULL,
      quantidade INTEGER NOT NULL, expira_em INTEGER NOT NULL, PRIMARY KEY(acao,origem,janela)
    );`);
  conexoes.set(caminho, db);
  return db;
}

function transacao<T>(operacao: (db: DatabaseSync) => T): T {
  const db = abrirRegistro();
  db.exec("BEGIN IMMEDIATE");
  try { const resultado = operacao(db); db.exec("COMMIT"); return resultado; }
  catch (erro) { db.exec("ROLLBACK"); throw erro; }
}

function localizacao(linha: LinhaLocalizacao | undefined): LocalizacaoPerfil | null {
  return linha ? { bancoId: linha.banco_id, perfilId: linha.perfil_id, usuarioId: linha.usuario_id } : null;
}

export function localizar(tipo: TipoRota, valor: string): LocalizacaoPerfil | null {
  const db = abrirRegistro();
  if (tipo === "usuario" || tipo === "perfil") {
    const campo = tipo === "usuario" ? "usuario_id" : "perfil_id";
    return localizacao(db.prepare(`SELECT banco_id,perfil_id,usuario_id FROM perfis WHERE ${campo}=?`).get(valor) as LinhaLocalizacao | undefined);
  }
  if (tipo === "reserva" || tipo === "token") {
    const campo = tipo === "reserva" ? "id" : "token";
    return localizacao(db.prepare(`SELECT r.banco_id,r.perfil_id,p.usuario_id FROM reservas r JOIN perfis p ON p.perfil_id=r.perfil_id WHERE r.${campo}=?`).get(valor) as LinhaLocalizacao | undefined);
  }
  return localizacao(db.prepare("SELECT banco_id,perfil_id,usuario_id FROM rotas WHERE tipo=? AND valor=?").get(tipo, valor) as LinhaLocalizacao | undefined);
}

export function alocarProfissional(usuarioId: string, slug: string): LocalizacaoPerfil {
  return transacao((db) => {
    const existente = localizar("usuario", usuarioId);
    const bancos = bancosConfigurados();
    const contagens = db.prepare("SELECT banco_id,COUNT(*) quantidade FROM perfis GROUP BY banco_id").all() as { banco_id: string; quantidade: number }[];
    const bancoId = existente?.bancoId ?? [...bancos].sort((a,b) =>
      (contagens.find(c=>c.banco_id===a.id)?.quantidade ?? 0) - (contagens.find(c=>c.banco_id===b.id)?.quantidade ?? 0))[0].id;
    const donoSlug = localizar("slug", slug);
    if (donoSlug && donoSlug.usuarioId !== usuarioId) throw new ErroAplicacao("CONFLITO", "Esse endereço de perfil já está em uso.");
    db.prepare("INSERT INTO perfis(usuario_id,banco_id) VALUES(?,?) ON CONFLICT(usuario_id) DO NOTHING").run(usuarioId,bancoId);
    db.prepare("INSERT INTO rotas(tipo,valor,banco_id,usuario_id,perfil_id) VALUES('slug',?,?,?,?) ON CONFLICT(tipo,valor) DO NOTHING")
      .run(slug,bancoId,usuarioId,existente?.perfilId ?? null);
    return { bancoId, usuarioId, perfilId: existente?.perfilId ?? null };
  });
}

export function liberarSlugSemGravacao(usuarioId:string,slug:string):void {
  abrirRegistro().prepare("DELETE FROM rotas WHERE tipo='slug' AND valor=? AND usuario_id=? AND perfil_id IS NULL").run(slug,usuarioId);
}

export function registrarPerfil(bancoId: string, perfil: PerfilCatalogo): void {
  transacao((db) => {
    const anterior = localizar("usuario", perfil.clerkUsuarioId);
    if (anterior && anterior.bancoId !== bancoId) throw new Error("O profissional ja possui outro banco de origem.");
    const dono = localizar("slug", perfil.slug);
    if (dono && dono.usuarioId !== perfil.clerkUsuarioId) throw new Error("Slug duplicado entre bancos.");
    const gravado = db.prepare(`INSERT INTO perfis(usuario_id,perfil_id,banco_id,atualizado_em,catalogo) VALUES(?,?,?,?,?)
      ON CONFLICT(usuario_id) DO UPDATE SET perfil_id=excluded.perfil_id, atualizado_em=excluded.atualizado_em,catalogo=excluded.catalogo
      WHERE excluded.atualizado_em >= perfis.atualizado_em`)
      .run(perfil.clerkUsuarioId,perfil.id,bancoId,perfil.atualizadoEm.toISOString(),JSON.stringify(perfil));
    if (!gravado.changes) return;
    db.prepare("DELETE FROM rotas WHERE perfil_id=? AND tipo IN ('slug','instancia','assinaturaMP','avaliacao')").run(perfil.id);
    const inserir = db.prepare("INSERT INTO rotas(tipo,valor,banco_id,usuario_id,perfil_id) VALUES(?,?,?,?,?) ON CONFLICT(tipo,valor) DO UPDATE SET perfil_id=excluded.perfil_id WHERE rotas.usuario_id=excluded.usuario_id AND rotas.banco_id=excluded.banco_id");
    inserir.run("slug",perfil.slug,bancoId,perfil.clerkUsuarioId,perfil.id);
    if (perfil.integracaoWhatsApp) inserir.run("instancia",perfil.integracaoWhatsApp.nomeInstancia,bancoId,perfil.clerkUsuarioId,perfil.id);
    if (perfil.assinatura?.mercadoPagoPreapprovalId) inserir.run("assinaturaMP",perfil.assinatura.mercadoPagoPreapprovalId,bancoId,perfil.clerkUsuarioId,perfil.id);
    for(const id of perfil.avaliacaoIds??[])inserir.run("avaliacao",id,bancoId,perfil.clerkUsuarioId,perfil.id);
  });
}

export function removerPerfilDoRegistro(perfilId: string): void {
  transacao((db) => {
    db.prepare("DELETE FROM rotas WHERE perfil_id=?").run(perfilId);
    db.prepare("DELETE FROM reservas WHERE perfil_id=?").run(perfilId);
    db.prepare("DELETE FROM perfis WHERE perfil_id=?").run(perfilId);
  });
}

export function registrarReserva(bancoId: string, reserva: {id:string;tokenPublico:string;perfilProfissionalId:string;clienteClerkUsuarioId:string|null}): void {
  const perfil = localizar("perfil",reserva.perfilProfissionalId);
  if (!perfil || perfil.bancoId !== bancoId) throw new Error("Reserva sem localizacao valida do profissional.");
  abrirRegistro().prepare(`INSERT INTO reservas(id,token,banco_id,perfil_id,cliente_id) VALUES(?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET cliente_id=excluded.cliente_id WHERE reservas.banco_id=excluded.banco_id`)
    .run(reserva.id,reserva.tokenPublico,bancoId,reserva.perfilProfissionalId,reserva.clienteClerkUsuarioId);
}

export function removerReservaDoRegistro(id: string): void { abrirRegistro().prepare("DELETE FROM reservas WHERE id=?").run(id); }
export function perfisDoRegistro(bancoId?: string): {perfil_id:string}[] {
  return abrirRegistro().prepare("SELECT perfil_id FROM perfis WHERE perfil_id IS NOT NULL AND (? IS NULL OR banco_id=?)").all(bancoId??null,bancoId??null) as {perfil_id:string}[];
}
export function listarCatalogo(): PerfilCatalogo[] {
  return (abrirRegistro().prepare("SELECT catalogo FROM perfis WHERE catalogo IS NOT NULL").all() as {catalogo:string}[]).map(({catalogo}) =>
    JSON.parse(catalogo, (chave,valor) => ["atualizadoEm","fimTeste","fimPeriodoAtual"].includes(chave) && typeof valor === "string" ? new Date(valor) : valor));
}
export function bancoSincronizado(bancoId: string): number { return Number(abrirRegistro().prepare("SELECT sincronizado_em FROM bancos WHERE id=?").get(bancoId)?.sincronizado_em ?? 0); }
export function marcarSincronizado(bancoId: string, instante: number): void { abrirRegistro().prepare("INSERT INTO bancos VALUES(?,?) ON CONFLICT(id) DO UPDATE SET sincronizado_em=excluded.sincronizado_em").run(bancoId,instante); }
export function marcarPendente(id: string,bancoId:string): void { abrirRegistro().prepare("INSERT INTO pendencias VALUES(?,?,?) ON CONFLICT(id) DO NOTHING").run(id,bancoId,Date.now()); }
export function concluirPendente(id:string):void { abrirRegistro().prepare("DELETE FROM pendencias WHERE id=?").run(id); }
export function temPendencias(bancoId:string):boolean { return !!abrirRegistro().prepare("SELECT 1 FROM pendencias WHERE banco_id=? LIMIT 1").get(bancoId); }
export function limparPendenciasAntigas(bancoId:string,ate:number):void { abrirRegistro().prepare("DELETE FROM pendencias WHERE banco_id=? AND criada_em<?").run(bancoId,ate); }
export function incrementarLimite(acao:string,origem:string,janela:number,expira:number,agora:number):number {
  const db=abrirRegistro();
  db.prepare("DELETE FROM limites WHERE expira_em<?").run(agora);
  return Number(db.prepare(`INSERT INTO limites VALUES(?,?,?,1,?) ON CONFLICT(acao,origem,janela)
    DO UPDATE SET quantidade=limites.quantidade+1,expira_em=excluded.expira_em RETURNING quantidade`).get(acao,origem,janela,expira)?.quantidade);
}
export async function copiarRegistro():Promise<void> {
  const destino=process.env.SHARD_REGISTRY_PATH;
  if (!destino || destino===":memory:") return;
  await backup(abrirRegistro(),destino+".backup.sqlite");
  chmodSync(destino+".backup.sqlite",0o600);
}
