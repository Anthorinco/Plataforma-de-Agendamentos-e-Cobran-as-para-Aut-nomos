import Image from "next/image";

import { combinarClasses } from "@/compartilhado/utils";

type MolduraProdutoProps = Readonly<{
  alt: string;
  imagemClara: string;
  imagemEscura: string;
  sizes: string;
  principal?: boolean;
  className?: string;
  aspecto?: string;
  posicao?: string;
  escala?: string;
}>;

export function MolduraProduto({
  alt,
  imagemClara,
  imagemEscura,
  sizes,
  principal = false,
  className,
  aspecto = "aspect-[16/10]",
  posicao = "object-top",
  escala = "scale-100",
}: MolduraProdutoProps) {
  return (
    <div
      role="img"
      aria-label={alt}
      className={combinarClasses("group relative isolate", className)}
    >
      <div className="overflow-hidden rounded-xl border bg-card">
        <div
          className={combinarClasses(
            "relative overflow-hidden bg-muted",
            aspecto,
          )}
        >
          <Image
            src={imagemClara}
            alt=""
            fill
            sizes={sizes}
            loading={principal ? "eager" : "lazy"}
            fetchPriority={principal ? "high" : "auto"}
            className={combinarClasses(
              "object-cover transition-transform duration-200 dark:hidden",
              posicao,
              escala,
            )}
          />
          <Image
            src={imagemEscura}
            alt=""
            fill
            sizes={sizes}
            loading={principal ? "eager" : "lazy"}
            className={combinarClasses(
              "hidden object-cover transition-transform duration-200 dark:block",
              posicao,
              escala,
            )}
          />
        </div>
      </div>
    </div>
  );
}
