import type { Prisma } from "@/gerado/prisma/client";

const SLUGS_PERFIL_DE_TESTE = [
  "anthonidev",
  "anthoni-dev",
  "barbearia-linha-fina-reels",
];

// As contas de teste continuam acessíveis pelo link, sem promoção no diretório/sitemap.
export const FILTRO_PERFIS_VISIVEIS = {
  AND: [
    { clerkUsuarioId: { not: "user_3IhSYOv3tvR0sFoNq4ayAUrmlXc" } },
    { slug: { notIn: SLUGS_PERFIL_DE_TESTE, mode: "insensitive" } },
  ],
} satisfies Prisma.PerfilProfissionalWhereInput;
