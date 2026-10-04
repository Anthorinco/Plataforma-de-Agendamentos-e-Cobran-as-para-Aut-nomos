import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "agendaJá — agenda para profissionais",
    short_name: "agendaJá",
    description: "Gerencie serviços, reservas e clientes pelo celular.",
    id: "/",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    background_color: "#171511",
    theme_color: "#171511",
    lang: "pt-BR",
    icons: [
      { src: "/icones/agendaja-pwa-v2.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icones/agendaja-pwa-v2-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/agendaja-pwa-v2-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
