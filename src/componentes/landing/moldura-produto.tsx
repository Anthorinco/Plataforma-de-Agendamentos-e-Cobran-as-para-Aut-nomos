import { CheckCircle2Icon, Clock3Icon } from "lucide-react";
import Image from "next/image";

type MolduraProdutoProps = Readonly<{
  alt: string;
  imagemClara: string;
  imagemEscura: string;
  sizes: string;
}>;

export function MolduraProduto({
  alt,
  imagemClara,
  imagemEscura,
  sizes,
}: MolduraProdutoProps) {
  return (
    <div
      role="img"
      aria-label={alt}
      data-home-palco
      className="home-moldura-palco relative"
    >
      <div className="home-moldura-corpo relative overflow-hidden border-y bg-card shadow-popover sm:rounded-xl sm:border">
        {/* Barra de janela editorial */}
        <div
          aria-hidden="true"
          className="flex items-center justify-between gap-3 border-b bg-muted/45 px-4 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2">
            <span className="flex gap-1.5">
              <span className="size-2.5 rounded-full bg-border" />
              <span className="size-2.5 rounded-full bg-border" />
              <span className="size-2.5 rounded-full bg-primary/60" />
            </span>
            <span className="ml-1 font-medium text-muted-foreground">
              Painel · Studio Marina Costa
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-attention/30 bg-attention-muted px-2.5 py-0.5 text-[11px] font-semibold text-attention">
              <Clock3Icon className="size-3" />1 pendente no topo
            </span>
            <span className="hidden items-center gap-1.5 rounded-full border border-success/30 bg-success-muted px-2.5 py-0.5 text-[11px] font-semibold text-success md:inline-flex">
              <CheckCircle2Icon className="size-3" />2 confirmados
            </span>
          </div>
        </div>

        <div className="relative aspect-[8/5] bg-muted">
          <Image
            src={imagemClara}
            alt=""
            fill
            sizes={sizes}
            loading="lazy"
            className="object-contain dark:hidden"
          />
          <Image
            src={imagemEscura}
            alt=""
            fill
            sizes={sizes}
            loading="lazy"
            className="hidden object-contain dark:block"
          />
          <div
            aria-hidden="true"
            className="home-moldura-reflexo pointer-events-none absolute inset-0"
          />
        </div>
      </div>
    </div>
  );
}
