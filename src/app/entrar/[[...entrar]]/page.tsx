"use client";

import { SignIn } from "@clerk/nextjs";

export default function PaginaEntrar() {
  return (
    <main id="conteudo-principal" className="grid min-h-svh place-items-center bg-muted/30 p-4">
      <SignIn path="/entrar" routing="path" signUpUrl="/cadastro" forceRedirectUrl="/painel" />
    </main>
  );
}
