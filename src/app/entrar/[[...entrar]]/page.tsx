"use client";

import { SignIn } from "@clerk/nextjs";

import { ShellAutenticacao } from "@/componentes/shell-autenticacao";

export default function PaginaEntrar() {
  return (
    <ShellAutenticacao>
      <SignIn
        path="/entrar"
        routing="path"
        signUpUrl="/cadastro"
        forceRedirectUrl="/painel"
      />
    </ShellAutenticacao>
  );
}
