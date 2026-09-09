import type { SVGProps } from "react";

import { combinarClasses } from "@/compartilhado/utils";

type LogoSimboloProps = SVGProps<SVGSVGElement> & { tamanho?: number };

export function LogoSimbolo({
  tamanho = 32,
  className,
  ...props
}: LogoSimboloProps) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={combinarClasses("shrink-0 text-primary", className)}
      {...props}
    >
      <rect x="14" y="16" width="72" height="72" rx="18" fill="currentColor" />
      <path
        d="M31 10v15M69 10v15"
        stroke="currentColor"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M29 39h42M30 59l13 13 28-27"
        className="stroke-primary-foreground"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
