import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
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
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#171511" },
  ],
};

type LayoutRaizProps = Readonly<{
  children: ReactNode;
}>;

const localizacaoClerk = {
  ...ptBR,
  signIn: {
    ...ptBR.signIn,
    emailCode: {
      ...ptBR.signIn?.emailCode,
      subtitle: "para continuar no agendaJá",
    },
    emailCodeMfa: {
      ...ptBR.signIn?.emailCodeMfa,
      subtitle: "para continuar no agendaJá",
    },
    emailLink: {
      ...ptBR.signIn?.emailLink,
      subtitle: "para continuar no agendaJá",
    },
    emailLinkMfa: {
      ...ptBR.signIn?.emailLinkMfa,
      subtitle: "para continuar no agendaJá",
    },
    start: {
      ...ptBR.signIn?.start,
      subtitle: "para continuar no agendaJá",
      titleCombined: "Continuar no agendaJá",
    },
  },
  signUp: {
    ...ptBR.signUp,
    continue: {
      ...ptBR.signUp?.continue,
      subtitle: "para continuar no agendaJá",
    },
    emailCode: {
      ...ptBR.signUp?.emailCode,
      subtitle: "para continuar no agendaJá",
    },
    emailLink: {
      ...ptBR.signUp?.emailLink,
      subtitle: "para continuar no agendaJá",
    },
    start: {
      ...ptBR.signUp?.start,
      subtitle: "para começar no agendaJá",
      subtitleCombined: "para começar no agendaJá",
    },
  },
};

export default async function LayoutRaiz({ children }: LayoutRaizProps) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${fonteDisplay.variable} ${fonteCorpo.variable}`}>
        <ClerkProvider
          dynamic
          localization={localizacaoClerk}
          appearance={{
            variables: {
              colorPrimary: "var(--primary)",
              colorPrimaryForeground: "var(--primary-foreground)",
              colorBackground: "var(--card)",
              colorForeground: "var(--foreground)",
              colorInput: "var(--background)",
              colorInputForeground: "var(--foreground)",
              colorMutedForeground: "var(--muted-foreground)",
              colorDanger: "var(--destructive)",
              borderRadius: "0.625rem",
              fontFamily: "var(--font-corpo), sans-serif",
            },
            elements: {
              cardBox: "border border-border shadow-none w-full",
              card: "shadow-none",
              rootBox: "w-full",
            },
          }}
          signInUrl="/entrar"
          signUpUrl="/cadastro"
        >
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
        </ClerkProvider>
      </body>
    </html>
  );
}
