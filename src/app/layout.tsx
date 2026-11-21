import type { Metadata, Viewport } from "next";
import { Archivo, Source_Sans_3 } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";

import { ProvedorTema } from "@/componentes/tema/provedor-tema";
import { Toaster } from "@/componentes/ui/sonner";
import { ConsentimentoMetricas } from "@/componentes/metricas/consentimento-metricas";
import {
  DESCRICAO_HOME,
  IMAGEM_COMPARTILHAMENTO,
  NOME_SITE,
  TITULO_HOME,
  URL_BASE_PUBLICA,
} from "@/compartilhado/seo";

import "./globals.css";

const fonteDisplay = Archivo({
  subsets: ["latin"],
  variable: "--font-display",
});

const fonteCorpo = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-corpo",
});

export const metadata: Metadata = {
  metadataBase: new URL(URL_BASE_PUBLICA),
  title: {
    default: TITULO_HOME,
    template: "%s | agendaJá",
  },
  description: DESCRICAO_HOME,
  keywords: [
    "agendaJá",
    "agendaJá Hubb7",
    "agendamento online",
    "sistema para barbearia",
    "sistema para salão de beleza",
    "agendamento whatsapp",
    "gestão de clientes autônomos",
  ],
  authors: [{ name: "agendaJá" }],
  creator: "agendaJá",
  publisher: "agendaJá",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: URL_BASE_PUBLICA,
    siteName: NOME_SITE,
    title: TITULO_HOME,
    description: DESCRICAO_HOME,
    images: [IMAGEM_COMPARTILHAMENTO],
  },
  twitter: {
    card: "summary_large_image",
    title: TITULO_HOME,
    description: DESCRICAO_HOME,
    images: [IMAGEM_COMPARTILHAMENTO],
  },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "agendaJá" },
  verification: {
    google: "cf3c72562a6cb214",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf7f2" },
    { media: "(prefers-color-scheme: dark)", color: "#171511" },
  ],
};

type LayoutRaizProps = Readonly<{
  children: ReactNode;
}>;

export default async function LayoutRaiz({ children }: LayoutRaizProps) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${fonteDisplay.variable} ${fonteCorpo.variable}`}>
        <ProvedorTema nonce={nonce}>
          <a
            href="#conteudo-principal"
            className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
          >
            Pular para o conteúdo
          </a>
          {children}
          <ConsentimentoMetricas />
          <Toaster richColors position="top-right" />
        </ProvedorTema>
      </body>
    </html>
  );
}
