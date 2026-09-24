import { expect, test } from "@playwright/test";

test.describe("Segurança HTTP, Tratamento de 404 e Webhooks", () => {
  test("BUG-09: retorna HTTP 404 real em perfil público inexistente", async ({
    request,
    page,
  }) => {
    const resposta = await request.get(
      "/p/perfil-totalmente-inexistente-xyz-12345",
    );
    expect(resposta.status()).toBe(404);

    await page.goto("/p/perfil-totalmente-inexistente-xyz-12345");
    await expect(
      page.getByRole("heading", { name: "Profissional não encontrado" }),
    ).toBeVisible();
    await expect(
      page.getByText("O link que você acessou pode estar desatualizado"),
    ).toBeVisible();
  });

  test("BUG-09: retorna HTTP 404 real em código de reserva inexistente", async ({
    request,
    page,
  }) => {
    const resposta = await request.get(
      "/reserva/token-totalmente-inexistente-xyz-12345",
    );
    expect(resposta.status()).toBe(404);

    await page.goto("/reserva/token-totalmente-inexistente-xyz-12345");
    await expect(
      page.getByRole("heading", { name: "Reserva não encontrada" }),
    ).toBeVisible();
    await expect(
      page.getByText("Não encontramos nenhuma reserva com este código"),
    ).toBeVisible();
  });

  test("BUG-16: retorna HTTP 405 Method Not Allowed ao tentar GET no webhook do WhatsApp", async ({
    request,
  }) => {
    const resposta = await request.get("/api/webhooks/whatsapp");
    expect(resposta.status()).toBe(405);
  });

  test("BUG-13: redireciona requisição deslogada no painel para login com HTTP 307", async ({
    request,
  }) => {
    const resposta = await request.get("/painel", { maxRedirects: 0 });
    expect(resposta.status()).toBe(307);
    const location = resposta.headers()["location"];
    expect(location).toBeDefined();
    expect(location).toContain("/entrar");
  });

  test("BUG-06: emite cabeçalho CSP único com nonce dinâmico e sem duplicação", async ({
    request,
  }) => {
    const resposta = await request.get("/");
    const headers = resposta.headers();
    const csp =
      headers["content-security-policy-report-only"] ||
      headers["content-security-policy"];
    expect(csp).toBeDefined();
    expect(csp).toContain("'nonce-");
    expect(csp).toContain("clerk");
    expect(csp).toContain("https://api.mercadopago.com");

    // Verifica que não há cabeçalhos duplicados conflitantes
    const rawHeaders = resposta.headersArray();
    const cspHeaders = rawHeaders.filter(
      (h) =>
        h.name.toLowerCase() === "content-security-policy" ||
        h.name.toLowerCase() === "content-security-policy-report-only",
    );
    expect(cspHeaders.length).toBe(1);
  });
});
