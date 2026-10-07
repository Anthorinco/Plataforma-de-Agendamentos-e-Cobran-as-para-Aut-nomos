import Image from "next/image";
import Link from "next/link";

import { combinarClasses } from "@/compartilhado/utils";

type MarcaProps = Readonly<{
  compacta?: boolean;
  className?: string;
  tamanho?: number;
}>;

export function Marca({ compacta = false, className, tamanho = 32 }: MarcaProps) {
  const largura = compacta ? Math.round((tamanho * 764) / 735) : Math.round((tamanho * 1454) / 335);
  const imagem = compacta ? "simbolo" : "logo";

  return (
    <Link
      href="/"
      aria-label="agendaJá"
      translate="no"
      className={combinarClasses(
        "group inline-flex min-h-11 shrink-0 items-center rounded-lg transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      <Image
        src={`/${imagem}-light-v3.svg`}
        alt=""
        aria-hidden="true"
        width={largura}
        height={tamanho}
        unoptimized
        loading="eager"
        className="shrink-0 dark:hidden"
      />
      <Image
        src={`/${imagem}-dark-v3.svg`}
        alt=""
        aria-hidden="true"
        width={largura}
        height={tamanho}
        unoptimized
        loading="eager"
        className="hidden shrink-0 dark:block"
      />
    </Link>
  );
}
