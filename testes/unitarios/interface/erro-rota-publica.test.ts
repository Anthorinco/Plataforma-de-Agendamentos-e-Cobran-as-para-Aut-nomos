import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({
  Show: ({ children }: { children: ReactNode }) => children,
  UserButton: () => createElement("span", null, "Conta"),
}));

import { ErroRotaPublica } from "@/componentes/publico/erro-rota-publica";

describe("ErroRotaPublica (BUG-03)", () => {
  it("renderiza mensagem de erro e preserva a propriedade retry para nova tentativa", () => {
    const retryFn = vi.fn();
    const erro = new Error("Falha temporária de rede");

    const elemento = createElement(ErroRotaPublica, {
      error: erro,
      retry: retryFn,
    });

    const html = renderToStaticMarkup(elemento);
    expect(html).toContain("Não foi possível abrir esta página");
    expect(html).toContain("Tentar novamente");
    expect(elemento.props.retry).toBe(retryFn);

    // Executa a função retry configurada
    elemento.props.retry();
    expect(retryFn).toHaveBeenCalledTimes(1);
  });
});
