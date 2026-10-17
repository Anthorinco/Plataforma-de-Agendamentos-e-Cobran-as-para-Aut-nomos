import { Webhook } from "svix";

import { excluirPerfilProfissionalPorClerkId } from "@/modulos/perfis/excluir-perfil";
import { variosBancos } from "@/compartilhado/config-bancos";
import { executarNoBanco } from "@/compartilhado/contexto-banco";
import { garantirIndicesIniciais } from "@/compartilhado/indices-bancos";
import { localizar } from "@/compartilhado/registro-bancos";

export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 256 * 1_024;

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.CLERK_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return Response.json(
      { recebido: false, erro: "Webhook do Clerk não configurado no servidor" },
      { status: 503 },
    );
  }

  const svixId = request.headers.get("svix-id");
  const svixTimestamp = request.headers.get("svix-timestamp");
  const svixSignature = request.headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return Response.json(
      { recebido: false, erro: "Cabeçalhos de assinatura do Svix ausentes" },
      { status: 400 },
    );
  }

  const tamanhoHeader = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(tamanhoHeader) && tamanhoHeader > MAX_PAYLOAD_BYTES) {
    return Response.json(
      { recebido: false, erro: "Payload muito grande" },
      { status: 413 },
    );
  }

  const corpoTexto = await request.text();
  if (Buffer.byteLength(corpoTexto, "utf8") > MAX_PAYLOAD_BYTES) {
    return Response.json(
      { recebido: false, erro: "Payload muito grande" },
      { status: 413 },
    );
  }

  let evento: {
    type: string;
    data: {
      id?: string;
      deleted?: boolean;
    };
  };

  try {
    const wh = new Webhook(secret);
    evento = wh.verify(corpoTexto, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as unknown as typeof evento;
  } catch {
    return Response.json(
      { recebido: false, erro: "Assinatura do webhook inválida" },
      { status: 400 },
    );
  }

  if (evento.type === "user.deleted") {
    const clerkUsuarioId = evento.data?.id;
    if (clerkUsuarioId) {
      if (variosBancos()) {
        await garantirIndicesIniciais();
        const local = localizar("usuario", clerkUsuarioId);
        if (local) await executarNoBanco(local.bancoId, () => excluirPerfilProfissionalPorClerkId(clerkUsuarioId), local.perfilId);
      } else {
        await excluirPerfilProfissionalPorClerkId(clerkUsuarioId);
      }
    }
  }

  return Response.json({ recebido: true });
}
