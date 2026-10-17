import type { Prisma } from "@/gerado/prisma/client";

const SLUGS_PERFIL_DE_TESTE = [
  "anthonidev",
  "anthoni-dev",
  "barbearia-linha-fina-reels",
];

export function perfilVisivelNoDiretorio(perfil: {clerkUsuarioId:string;slug:string}): boolean {
  return perfil.clerkUsuarioId !== "user_3IhSYOv3tvR0sFoNq4ayAUrmlXc" &&
    !SLUGS_PERFIL_DE_TESTE.includes(perfil.slug.toLowerCase());
}

// As contas de teste continuam acessíveis pelo link, sem promoção no diretório/sitemap.
export const FILTRO_PERFIS_VISIVEIS = {
  AND: [
    { clerkUsuarioId: { not: "user_3IhSYOv3tvR0sFoNq4ayAUrmlXc" } },
    { slug: { notIn: SLUGS_PERFIL_DE_TESTE, mode: "insensitive" } },
  ],
} satisfies Prisma.PerfilProfissionalWhereInput;
