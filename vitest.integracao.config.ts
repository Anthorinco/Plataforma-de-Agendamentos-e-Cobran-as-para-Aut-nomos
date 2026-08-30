import { fileURLToPath } from "node:url";
import type { UserConfig } from "vite";

export default {
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./testes/suporte/server-only.ts", import.meta.url),
      ),
    },
  },
  test: {
    include: ["testes/integracao/**/*.test.ts"],
  },
} as UserConfig & { test: Record<string, unknown> };
