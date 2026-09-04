import type { ReactNode } from "react";
import { auth } from "@clerk/nextjs/server";

import { NavegacaoPainel } from "@/componentes/painel/navegacao-painel";

export default async function LayoutPainel({ children }: Readonly<{ children: ReactNode }>) {
  await auth.protect();
  return (
    <div className="min-h-svh bg-muted/20 lg:pl-60">
      <NavegacaoPainel />
      <main
        id="conteudo-principal"
        className="mx-auto w-full max-w-7xl 2xl:max-w-[1600px] 3xl:max-w-[1920px] px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-8"
      >
        {children}
      </main>
    </div>
  );
}
