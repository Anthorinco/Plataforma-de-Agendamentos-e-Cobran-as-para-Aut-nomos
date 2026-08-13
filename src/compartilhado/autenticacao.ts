import { auth, currentUser } from "@clerk/nextjs/server";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

export type UsuarioAutenticado = Readonly<{
  clerkUsuarioId: string;
  fotoUrl: string | null;
}>;

export async function obterClerkUsuarioIdOpcional(): Promise<string | null> {
  try {
    const { userId } = await auth();
    return userId;
  } catch {
    return null;
  }
}

export async function exigirUsuarioAutenticado(): Promise<UsuarioAutenticado> {
  const { userId } = await auth();

  if (!userId) {
    throw new ErroAplicacao("NAO_AUTENTICADO", "Entre para continuar.");
  }

  const usuario = await currentUser();

  return {
    clerkUsuarioId: userId,
    fotoUrl: usuario?.imageUrl ?? null,
  };
}
