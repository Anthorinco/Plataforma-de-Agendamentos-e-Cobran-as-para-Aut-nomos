import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ROBOTS_NAO_INDEXAR } from "@/compartilhado/seo";

export const metadata: Metadata = {
  title: "Entrar",
  robots: ROBOTS_NAO_INDEXAR,
};

export default function LayoutEntrar({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
