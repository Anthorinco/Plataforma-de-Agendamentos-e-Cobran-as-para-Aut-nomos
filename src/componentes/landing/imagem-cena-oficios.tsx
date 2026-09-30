import Image, { getImageProps } from "next/image";
import { preload } from "react-dom";

import cena480AVIF from "../../../public/imagens/cenas-oficios-mobile-v1-480.avif";
import cena828AVIF from "../../../public/imagens/cenas-oficios-mobile-v1-828.avif";
import cena1280AVIF from "../../../public/imagens/cenas-oficios-mobile-v1-1280.avif";
import cena480WebP from "../../../public/imagens/cenas-oficios-mobile-v1-480.webp";
import cena828WebP from "../../../public/imagens/cenas-oficios-mobile-v1-828.webp";
import cena1280WebP from "../../../public/imagens/cenas-oficios-mobile-v1-1280.webp";

const mediaCelular = "(max-width: 639px)";
const tamanhosCena =
  "(min-width: 1280px) 747px, (min-width: 1024px) 58.33vw, 100vw";
const fontesAVIF = [cena480AVIF, cena828AVIF, cena1280AVIF]
  .map((imagem) => `${imagem.src} ${imagem.width}w`)
  .join(", ");
const fontesWebP = [cena480WebP, cena828WebP, cena1280WebP]
  .map((imagem) => `${imagem.src} ${imagem.width}w`)
  .join(", ");
const { props: cenaDesktop } = getImageProps({
  src: "/imagens/cenas-oficios-v2.webp",
  alt: "",
  fill: true,
  sizes: tamanhosCena,
});

export function ImagemCenaOficios() {
  // Um único formato recebe preload, limitado ao celular, sem download duplicado.
  // Os arquivos já comprimidos evitam redimensionamento no servidor a cada cache frio.
  preload(cena828AVIF.src, {
    as: "image",
    type: "image/avif",
    media: mediaCelular,
    imageSrcSet: fontesAVIF,
    imageSizes: "100vw",
    fetchPriority: "high",
  });

  return (
    <picture className="absolute inset-0">
      <source
        media="(min-width: 1024px)"
        srcSet={cenaDesktop.srcSet}
        sizes={tamanhosCena}
      />
      <source
        media={mediaCelular}
        type="image/avif"
        srcSet={fontesAVIF}
        sizes="100vw"
      />
      <source
        media={mediaCelular}
        type="image/webp"
        srcSet={fontesWebP}
        sizes="100vw"
      />
      <Image
        src="/imagens/cenas-oficios-v1.webp"
        alt="Cena editorial ilustrativa: barbeiro corta o cabelo de um cliente enquanto profissional cuida de cabelos cacheados"
        fill
        loading="eager"
        fetchPriority="high"
        sizes={tamanhosCena}
        className="object-contain"
      />
    </picture>
  );
}
