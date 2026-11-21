import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { obterEstadoCabecalhoPublico } from "@/componentes/publico/estado-cabecalho-publico";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { obterReservaPublicaAction } from "@/modulos/agenda/acoes";
import { PainelReservaCliente } from "@/modulos/agenda/componentes/painel-reserva-cliente";

export const metadata: Metadata = {
  title: "Sua reserva",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    noarchive: true,
  },
};

export const dynamic = "force-dynamic";

type PaginaReservaProps = Readonly<{
  params: Promise<{ token: string }>;
}>;

export default async function PaginaReserva({ params }: PaginaReservaProps) {
  const { token } = await params;
  const [resultado, estadoCabecalho] = await Promise.all([
    obterReservaPublicaAction({ tokenReserva: token }),
    obterEstadoCabecalhoPublico(),
  ]);

  if (!resultado.sucesso) {
    if (
      resultado.erro.codigo === "NAO_ENCONTRADO" ||
      resultado.erro.codigo === "DADOS_INVALIDOS"
    ) {
      notFound();
    }
    return (
      <div className="min-h-[100dvh]">
        <CabecalhoPublico {...estadoCabecalho} />
        <main id="conteudo-principal" className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
          <ErroConteudo erro={resultado.erro} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh]">
      <CabecalhoPublico {...estadoCabecalho} />
      <main id="conteudo-principal" className="mx-auto w-full max-w-6xl 2xl:max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <PainelReservaCliente
          reservaInicial={resultado.dados}
          turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null}
        />
      </main>
    </div>
  );
}
