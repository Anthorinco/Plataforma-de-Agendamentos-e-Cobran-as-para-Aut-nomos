import type { Metadata } from "next";

import { CabecalhoPublico } from "@/componentes/cabecalho-publico";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { obterReservaPublicaAction } from "@/modulos/agenda/acoes";
import { PainelReservaCliente } from "@/modulos/agenda/componentes/painel-reserva-cliente";

export const metadata: Metadata = {
  title: "Sua reserva",
};

export const dynamic = "force-dynamic";

type PaginaReservaProps = Readonly<{
  params: Promise<{ token: string }>;
}>;

export default async function PaginaReserva({ params }: PaginaReservaProps) {
  const { token } = await params;
  const resultado = await obterReservaPublicaAction({ tokenReserva: token });

  return (
    <div className="min-h-[100dvh]">
      <CabecalhoPublico />
      <main id="conteudo-principal" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {resultado.sucesso ? (
          <PainelReservaCliente
            reservaInicial={resultado.dados}
            turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null}
          />
        ) : (
          <ErroConteudo erro={resultado.erro} />
        )}
      </main>
    </div>
  );
}
