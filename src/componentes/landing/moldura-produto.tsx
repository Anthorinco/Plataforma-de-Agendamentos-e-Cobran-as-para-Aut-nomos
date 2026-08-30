import Image from "next/image";

import { combinarClasses } from "@/compartilhado/utils";

type MolduraProdutoProps = Readonly<{
  alt: string;
  imagemClara: string;
  imagemEscura: string;
  sizes: string;
  principal?: boolean;
  inclinada?: boolean;
  className?: string;
}>;

export function MolduraProduto({
  alt,
  imagemClara,
  imagemEscura,
  sizes,
  principal = false,
  inclinada = false,
  className,
}: MolduraProdutoProps) {
  return (
    <div
      role="img"
      aria-label={alt}
      className={combinarClasses("group relative isolate", className)}
    >
      <div
        className="pointer-events-none absolute -inset-3 rounded-2xl bg-primary/10 blur-3xl sm:-inset-5 dark:bg-primary/5"
        aria-hidden="true"
      />
      <div
        className={combinarClasses(
          "relative overflow-hidden rounded-2xl border bg-card p-1.5 shadow-xl shadow-primary/10 ring-1 ring-border/70 transition-transform duration-500 supports-[backdrop-filter]:bg-card/80 supports-[backdrop-filter]:backdrop-blur-xl dark:bg-card dark:shadow-none dark:supports-[backdrop-filter]:bg-card/85 motion-reduce:transition-none",
          inclinada &&
            "lg:rotate-[1.5deg] lg:group-hover:rotate-[0.5deg]",
        )}
      >
        <div
          className="flex h-8 items-center border-b bg-muted/70 px-3 dark:bg-muted/45"
          aria-hidden="true"
        >
          <span className="h-1.5 w-14 rounded-full bg-border" />
        </div>
        <div className="relative aspect-[16/10] overflow-hidden rounded-b-xl bg-muted">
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
