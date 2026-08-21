import { expect, test } from "@playwright/test";

test("apresenta a proposta do produto e as rotas principais", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Menos mensagens no WhatsApp/ }),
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
