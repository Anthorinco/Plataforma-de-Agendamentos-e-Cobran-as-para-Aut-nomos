import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("next/script", () => ({
  default: ({ id, src }: { id?: string; src?: string }) =>
    createElement("script", { "data-testid": id, src }),
}));

import { BotaoPreferenciasMetricas } from "@/componentes/metricas/botao-preferencias-metricas";
import { ConsentimentoMetricas } from "@/componentes/metricas/consentimento-metricas";

describe("componentes de consentimento e métricas", () => {
  it("renderiza o botão de preferências no rodapé com rótulo acessível", () => {
    const html = renderToStaticMarkup(createElement(BotaoPreferenciasMetricas));
    expect(html).toContain("Preferências de métricas");
    expect(html).toContain('type="button"');
  });

  it("não renderiza scripts nem banner no SSR antes do consentimento do cliente", () => {
    const html = renderToStaticMarkup(createElement(ConsentimentoMetricas));
    expect(html).toBe("");
    expect(html).not.toContain("googletagmanager");
    expect(html).not.toContain("clarity.ms");
  });
});
