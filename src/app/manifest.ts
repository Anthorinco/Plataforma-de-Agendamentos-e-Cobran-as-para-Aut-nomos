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
      { src: "/icones/agendaja-pwa-v1-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/agendaja-pwa-v1-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
