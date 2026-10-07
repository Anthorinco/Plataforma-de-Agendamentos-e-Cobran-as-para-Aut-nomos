import { describe, expect, it } from "vitest";

import { normalizarAbaAgenda } from "@/modulos/agenda/abas";

describe("aba da agenda na URL", () => {
  it.each(["reservas", "horarios", "bloqueios"] as const)(
    "preserva a aba válida %s",
    (aba) => {
      expect(normalizarAbaAgenda(aba)).toBe(aba);
    },
  );

  it("retorna para reservas quando a URL contém uma aba desconhecida", () => {
    expect(normalizarAbaAgenda("qualquer-coisa")).toBe("reservas");
  });
});
