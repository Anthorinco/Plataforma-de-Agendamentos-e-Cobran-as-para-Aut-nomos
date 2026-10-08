"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

type ProvedorTemaProps = Readonly<{ children: ReactNode; nonce?: string }>;

export function ProvedorTema({ children, nonce }: ProvedorTemaProps) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      nonce={nonce}
    >
      {children}
    </ThemeProvider>
  );
}
