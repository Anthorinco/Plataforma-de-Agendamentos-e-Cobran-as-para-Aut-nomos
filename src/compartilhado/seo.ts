import type { Metadata } from "next";

export const URL_BASE_PUBLICA = (
  process.env.NEXT_PUBLIC_APP_URL || "https://agendaja.hubb7.com"
).replace(/\/+$/, "");

export const NOME_SITE = "agendaJá";
export const TITULO_HOME =
  "agendaJá Hubb7 | Agendamento para barbearias e salões";
export const DESCRICAO_HOME =
  "No agendaJá Hubb7, divulgue serviços, receba pedidos de horário e confirme reservas. Agendamento online para barbearias e salões de beleza.";

export const IMAGEM_COMPARTILHAMENTO = {
  url: "/prints/dashboard-escuro-v3.webp",
  width: 2400,
  height: 1500,
  alt: "Painel do agendaJá",
};

export const ROBOTS_NAO_INDEXAR = {
  index: false,
  follow: true,
  googleBot: { index: false, follow: true },
} satisfies Metadata["robots"];

type MetadadosPagina = Readonly<{
  caminho: string;
  titulo: string;
  descricao: string;
  imagemUrl?: string | null;
  tituloAbsoluto?: boolean;
}>;

export function criarMetadadosPagina({
  caminho,
  titulo,
  descricao,
  imagemUrl,
  tituloAbsoluto = false,
}: MetadadosPagina): Metadata {
  const tituloCompleto = tituloAbsoluto ? titulo : `${titulo} | ${NOME_SITE}`;
  const imagens = imagemUrl
    ? [{ url: imagemUrl, alt: tituloCompleto }]
    : [IMAGEM_COMPARTILHAMENTO];

  return {
    title: tituloAbsoluto ? { absolute: titulo } : titulo,
    description: descricao,
    alternates: { canonical: caminho },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: caminho,
      siteName: NOME_SITE,
      title: tituloCompleto,
      description: descricao,
      images: imagens,
    },
    twitter: {
      card: "summary_large_image",
      title: tituloCompleto,
      description: descricao,
      images: imagens,
    },
  };
}
