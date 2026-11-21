import { ptBR } from "@clerk/localizations";
import { ClerkProvider } from "@clerk/nextjs";
import type { ReactNode } from "react";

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

export function ProvedorClerk({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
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
      {children}
    </ClerkProvider>
  );
}
