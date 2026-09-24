import type { ReactNode } from "react";

export function MovimentoHome({ children, className }: Readonly<{ children: ReactNode; className?: string }>) {
  return <div className={className} data-home-motion>{children}</div>;
}
