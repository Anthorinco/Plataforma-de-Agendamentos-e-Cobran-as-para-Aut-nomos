import type { MetadataRoute } from "next";
import { URL_BASE_PUBLICA } from "@/compartilhado/seo";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = URL_BASE_PUBLICA;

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
