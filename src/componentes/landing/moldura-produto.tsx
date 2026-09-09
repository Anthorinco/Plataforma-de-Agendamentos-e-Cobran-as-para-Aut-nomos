import Image from "next/image";

import { combinarClasses } from "@/compartilhado/utils";

type MolduraProdutoProps = Readonly<{
  alt: string;
  imagemClara: string;
  imagemEscura: string;
  sizes: string;
  principal?: boolean;
  className?: string;
}>;

export function MolduraProduto({
  alt,
  imagemClara,
  imagemEscura,
  sizes,
  principal = false,
  className,
}: MolduraProdutoProps) {
  return (
    <div
      role="img"
      aria-label={alt}
      className={combinarClasses("group relative isolate", className)}
    >
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="relative aspect-[16/10] overflow-hidden bg-muted">
          <Image
            src={imagemClara}
            alt=""
            fill
            sizes={sizes}
            loading={principal ? "eager" : "lazy"}
            fetchPriority={principal ? "high" : "auto"}
            className="object-cover object-top dark:hidden"
          />
          <Image
            src={imagemEscura}
            alt=""
            fill
            sizes={sizes}
            loading={principal ? "eager" : "lazy"}
            className="hidden object-cover object-top dark:block"
          />
        </div>
      </div>
    </div>
  );
}
