import type { Metadata } from "next";

import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { TutorialInstalacao } from "./tutorial-instalacao";

export const metadata: Metadata = {
  title: "Como Instalar o App",
  description:
    "Aprenda a instalar o agendaJá como aplicativo no seu celular Android ou iPhone.",
};

export default function PaginaInstalarApp() {
  return (
    <>
      <CabecalhoPagina
        titulo="Instalar no Celular"
        descricao="Guia passo a passo para adicionar o agendaJá à tela inicial do seu iPhone ou Android."
      />
      <TutorialInstalacao />
    </>
  );
}
