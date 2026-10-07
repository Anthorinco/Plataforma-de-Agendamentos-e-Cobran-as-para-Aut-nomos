"use client";

import { SignUp } from "@clerk/nextjs";

import { ShellAutenticacao } from "@/componentes/publico/shell-autenticacao";

export default function PaginaCadastro() {
  return (
    <ShellAutenticacao cadastro>
      <SignUp
        path="/cadastro"
        routing="path"
        signInUrl="/entrar"
        forceRedirectUrl="/painel/perfil"
      />
    </ShellAutenticacao>
  );
}
