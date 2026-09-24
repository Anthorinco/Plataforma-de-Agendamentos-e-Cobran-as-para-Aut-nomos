export const CORES_PERFIL = {
  "#D97706": { claro: "#9A5100", escuro: "#FBBF24" },
  "#059669": { claro: "#006B4B", escuro: "#34D399" },
  "#DC2626": { claro: "#A61B1B", escuro: "#F87171" },
  "#2563EB": { claro: "#1D4ED8", escuro: "#60A5FA" },
} as const;

export function obterCoresPerfil(cor: string | null) {
  return cor ? CORES_PERFIL[cor as keyof typeof CORES_PERFIL] ?? null : null;
}
