import { expect, test } from "@playwright/test";

test("apresenta a proposta do produto e as rotas principais", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Menos tempo organizando a agenda/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", {
      name: /Demonstração do aplicativo agendaJá no smartphone/i,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Explorar profissionais" }),
  ).toHaveAttribute("href", "/profissionais");
});

test("alterna entre os temas claro e escuro", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.getByRole("button", { name: "Alternar tema" }).first().click();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("abre o menu público no celular", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir menu" }).click();

  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Profissionais" }),
  ).toHaveAttribute("href", "/profissionais");
});

test("mantém os filtros do diretório na URL", async ({ page }) => {
  await page.goto("/profissionais");
  await page.getByLabel("Nome ou perfil profissional").fill("Joana");
  await page.getByLabel("Cidade").fill("Maceió");
  await page.getByLabel("Categoria ou profissão").selectOption("TATUAGEM");

  await expect.poll(() => {
    const url = new URL(page.url());
    return {
      busca: url.searchParams.get("busca"),
      cidade: url.searchParams.get("cidade"),
      categoria: url.searchParams.get("categoria"),
    };
  }).toEqual({ busca: "Joana", cidade: "Maceió", categoria: "TATUAGEM" });
});
