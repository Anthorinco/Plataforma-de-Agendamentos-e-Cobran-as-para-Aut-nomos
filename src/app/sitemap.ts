import type { MetadataRoute } from "next";
import { obterPrisma } from "@/compartilhado/prisma";
import { inclusaoSituacaoPerfil, obterPendenciasDoRegistro } from "@/modulos/perfis/consultas";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://agendaja.hubb7.com").replace(/\/$/, "");

  const rotasEstaticas: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/profissionais`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contato`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/termos`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/privacidade`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/reembolso`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  try {
    const prisma = obterPrisma();
    const perfis = await prisma.perfilProfissional.findMany({
      include: inclusaoSituacaoPerfil,
    });

    const agora = new Date();
    const rotasPerfis: MetadataRoute.Sitemap = perfis.filter((perfil) =>
      obterPendenciasDoRegistro(perfil, agora).length === 0,
    ).map((perfil) => ({
      url: `${baseUrl}/p/${perfil.slug}`,
      lastModified: perfil.atualizadoEm,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    return [...rotasEstaticas, ...rotasPerfis];
  } catch {
    return rotasEstaticas;
  }
}
