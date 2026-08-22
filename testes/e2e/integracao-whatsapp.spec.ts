import { expect, test } from "@playwright/test";

test.describe("integração WhatsApp do painel", () => {
  test.skip(
    !process.env.PLAYWRIGHT_STORAGE_STATE,
    "Exige uma sessão Clerk de profissional salva em PLAYWRIGHT_STORAGE_STATE.",
  );

  test("mostra o aviso e bloqueia a conexão até o aceite", async ({ page }) => {
    await page.goto("/painel/integracoes");

    await expect(
      page.getByRole("heading", { name: "Leia antes de conectar um número" }),
    ).toBeVisible();
    await expect(page.getByText("número exclusivo de trabalho")).toBeVisible();
    await expect(page.getByText("Google Agenda")).toHaveCount(0);

    const conectar = page.getByRole("button", { name: "Gerar QR Code" });
    await expect(conectar).toBeDisabled();
    await page.getByRole("checkbox").check();
    await expect(conectar).toBeEnabled();
  });

  test("gera QR, verifica, pausa e desconecta no ambiente real de teste", async ({
    page,
  }) => {
    test.skip(
      process.env.E2E_WHATSAPP_REAL !== "true",
      "A conexão real só roda quando E2E_WHATSAPP_REAL=true.",
    );
    await page.goto("/painel/integracoes");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Gerar QR Code" }).click();
    await expect(
      page.getByRole("img", { name: "QR Code para conectar o WhatsApp" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Verificar conexão" }).click();
    await expect(page.getByText("Conectado", { exact: true })).toBeVisible({
      timeout: 60_000,
    });

    const bot = page.getByRole("switch", { name: /Ativo|Pausado/ });
    if ((await bot.getAttribute("data-state")) === "unchecked") await bot.click();
    await expect(bot).toHaveAttribute("data-state", "checked");
    await bot.click();
    await expect(bot).toHaveAttribute("data-state", "unchecked");

    await page.getByRole("button", { name: "Desconectar" }).click();
    await expect(page.getByText("Desconectado", { exact: true })).toBeVisible();
    await page.getByRole("checkbox").check();
    await expect(page.getByRole("button", { name: "Gerar QR Code" })).toBeEnabled();
  });
});
