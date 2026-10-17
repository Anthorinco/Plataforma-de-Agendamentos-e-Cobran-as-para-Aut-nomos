import type { MetadataRoute } from "next";
import { obterPrisma } from "@/compartilhado/prisma";
import { URL_BASE_PUBLICA } from "@/compartilhado/seo";
import { inclusaoSituacaoPerfil, obterPendenciasDoRegistro } from "@/modulos/perfis/consultas";
import { FILTRO_PERFIS_VISIVEIS } from "@/modulos/perfis/visibilidade";
import { perfilVisivelNoDiretorio } from "@/modulos/perfis/visibilidade";
import { variosBancos } from "@/compartilhado/config-bancos";
import { garantirIndicesIniciais } from "@/compartilhado/indices-bancos";
import { listarCatalogo } from "@/compartilhado/registro-bancos";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = URL_BASE_PUBLICA;

  const rotasEstaticas: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/profissionais`,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contato`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/termos`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/privacidade`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/reembolso`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  try {
    if (variosBancos()) await garantirIndicesIniciais();
    const perfis = variosBancos() ? listarCatalogo().filter(perfilVisivelNoDiretorio) : await (await obterPrisma()).perfilProfissional.findMany({
      where: FILTRO_PERFIS_VISIVEIS,
      include: inclusaoSituacaoPerfil,
    });

    const agora = new Date();
    const rotasPerfis: MetadataRoute.Sitemap = perfis.filter((perfil) =>
      obterPendenciasDoRegistro(perfil, agora).length === 0,
    ).map((perfil) => ({
      url: `${baseUrl}/p/${encodeURIComponent(perfil.slug)}`,
      lastModified: perfil.atualizadoEm,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    return [...rotasEstaticas, ...rotasPerfis];
  } catch {
    return rotasEstaticas;
  }
}
