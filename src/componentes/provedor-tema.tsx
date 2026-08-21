"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

type ProvedorTemaProps = Readonly<{ children: ReactNode }>;

export function ProvedorTema({ children }: ProvedorTemaProps) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  );
}
