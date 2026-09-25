import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
import { Archivo, Source_Sans_3 } from "next/font/google";
import type { ReactNode } from "react";

import { ProvedorTema } from "@/componentes/provedor-tema";
import { Toaster } from "@/componentes/ui/sonner";
import { ConsentimentoMetricas } from "@/componentes/consentimento-metricas";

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
  title: {
    default: "agendaJá",
    template: "%s | agendaJá",
  },
  description:
    "Agendamentos e registro de cobranças para barbearias e salões de beleza.",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "agendaJá" },
  icons: {
    icon: [
      {
        url: "/favicon-light-v2.png?v=2",
        type: "image/png",
        sizes: "64x64",
      },
      {
        url: "/favicon-dark-v2.png?v=2",
        type: "image/png",
        sizes: "64x64",
        media: "(prefers-color-scheme: dark)",
      },
    ],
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

export default function LayoutRaiz({ children }: LayoutRaizProps) {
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
          <ProvedorTema>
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
