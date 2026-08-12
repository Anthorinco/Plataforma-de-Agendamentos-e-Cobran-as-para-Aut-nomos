import { expect, test } from "@playwright/test";

test("abre a página inicial do scaffold", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "Estrutura inicial pronta para evoluir.",
    }),
  ).toBeVisible();
});
