import Image from "next/image";
import Link from "next/link";

import { combinarClasses } from "@/compartilhado/utils";

type MarcaProps = Readonly<{
  compacta?: boolean;
  className?: string;
  tamanho?: number;
}>;

export function Marca({ compacta = false, className, tamanho = 32 }: MarcaProps) {
  return (
    <Link
      href="/"
      aria-label="agendaJá"
      translate="no"
      className={combinarClasses(
        "group inline-flex min-h-11 items-center gap-2.5 rounded-lg font-display font-bold tracking-tight text-foreground transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      <Image
        src="/logo-light-v2.png"
        alt=""
        width={tamanho}
        height={tamanho}
        sizes={`${tamanho}px`}
        className="shrink-0 mix-blend-multiply dark:hidden"
      />
      <Image
        src="/logo-dark-v2.png"
        alt=""
        width={tamanho}
        height={tamanho}
        sizes={`${tamanho}px`}
        className="hidden shrink-0 mix-blend-screen dark:block"
      />
      {compacta ? null : (
        <span className="text-lg font-extrabold tracking-tight text-foreground" aria-hidden="true">
          agenda<span className="text-primary">Já</span>
        </span>
      )}
    </Link>
  );
}
