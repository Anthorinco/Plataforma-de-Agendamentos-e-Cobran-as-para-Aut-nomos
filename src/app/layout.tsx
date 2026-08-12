import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "SaaS Agendamentos",
  description: "Estrutura inicial da plataforma de agendamentos.",
};

type LayoutRaizProps = Readonly<{
  children: ReactNode;
}>;

export default function LayoutRaiz({ children }: LayoutRaizProps) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
