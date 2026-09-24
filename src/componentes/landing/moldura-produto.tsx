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
    <div role="img" aria-label={alt}>
      <div className="overflow-hidden border-y bg-card sm:rounded-xl sm:border">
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
        </div>
      </div>
    </div>
  );
}
