"use client";

import { SignUp } from "@clerk/nextjs";

export default function PaginaCadastro() {
  return (
    <main id="conteudo-principal" className="grid min-h-svh place-items-center bg-muted/30 p-4">
      <SignUp path="/cadastro" routing="path" signInUrl="/entrar" forceRedirectUrl="/painel/perfil" />
    </main>
  );
}
