import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://agendaja.hubb7.com").replace(/\/$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/profissionais",
          "/p/",
          "/termos",
          "/privacidade",
          "/reembolso",
          "/contato",
        ],
        disallow: ["/reserva/", "/painel/", "/api/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
