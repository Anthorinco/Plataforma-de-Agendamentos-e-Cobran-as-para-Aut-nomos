import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ProvedorClerk } from "@/componentes/autenticacao/provedor-clerk";
import { ROBOTS_NAO_INDEXAR } from "@/compartilhado/seo";

export const metadata: Metadata = {
  title: "Criar meu perfil",
  robots: ROBOTS_NAO_INDEXAR,
};

export default function LayoutCadastro({ children }: Readonly<{ children: ReactNode }>) {
  return <ProvedorClerk>{children}</ProvedorClerk>;
}
