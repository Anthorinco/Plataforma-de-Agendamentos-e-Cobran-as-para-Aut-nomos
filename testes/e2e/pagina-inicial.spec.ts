import { expect, test } from "@playwright/test";

test("apresenta proposta clara, hierarquia tipográfica, jornada estável e preços sem Clerk na home", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const requisicoesSdkClerk: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (
      url.includes("/npm/@clerk/") ||
      url.includes("clerk.browser") ||
      url.includes("ui.browser") ||
      url.includes("/v1/environment") ||
      (url.includes("/v1/client") && !url.includes("/v1/client/handshake"))
    ) {
      requisicoesSdkClerk.push(url);
    }
  });

  await page.goto("/");

  const h1 = page.getByRole("heading", {
    level: 1,
    name: /Agenda online para barbearias e salões/,
  });
  await expect(h1).toBeVisible();

  const tamanhosTitulos = await page.evaluate(() => {
    const h1El = document.querySelector("h1");
    const h2Els = Array.from(document.querySelectorAll("h2"));
    const h1Px = h1El ? parseFloat(getComputedStyle(h1El).fontSize) : 0;
    const maxH2Px = Math.max(
      0,
      ...h2Els.map((el) => parseFloat(getComputedStyle(el).fontSize)),
    );
    return { h1Px, maxH2Px };
  });
  expect(tamanhosTitulos.h1Px).toBeGreaterThan(tamanhosTitulos.maxH2Px);

  expect(requisicoesSdkClerk).toEqual([]);
  await expect(page.locator('script[src*="clerk"]')).toHaveCount(0);

  await expect(
    page.getByRole("link", { name: "Criar meu perfil grátis" }).first(),
  ).toHaveAttribute("href", "/cadastro");
  await expect(
    page.getByRole("link", { name: "Ver como funciona" }),
  ).toHaveAttribute("href", "#jornada");

  // Jornada interativa mantém altura estável entre todas as etapas
  const secaoJornada = page.locator("#jornada");
  await secaoJornada.scrollIntoViewIfNeeded();
  const alturas: number[] = [];
  for (const rotuloAba of ["01 · Serviços", "02 · Horário", "03 · Confirmação"]) {
    await page.getByRole("tab", { name: rotuloAba }).click();
    const box = await secaoJornada.boundingBox();
    expect(box).not.toBeNull();
    alturas.push(Math.round(box!.height));
  }
  expect(Math.max(...alturas) - Math.min(...alturas)).toBeLessThanOrEqual(1);
  await expect(secaoJornada.getByText("agendaja.hubb7.com/painel")).toBeVisible();

  // Prévia do painel e modal de ampliação
  const printPainel = page
    .locator('img[src="/prints/dashboard-claro-v3.webp"], img[src*="dashboard-claro-v3.webp"]')
    .first();
  await printPainel.scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Ampliar prévia" }).click();
  await expect(
    page.getByRole("dialog", { name: "Prévia do painel agendaJá" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  // Preços e FAQ
  await expect(
    page.locator("#precos").getByText(/R\$\s*29,90/).first(),
  ).toBeVisible();
  await expect(
    page.locator("#precos").getByText(/R\$\s*39,90/).first(),
  ).toBeVisible();

  const primeiraDuvida = page
    .locator("#duvidas summary")
    .filter({ hasText: "O valor do plano é por estabelecimento" });
  await primeiraDuvida.scrollIntoViewIfNeeded();
  await primeiraDuvida.click();
  await expect(
    page.locator("#duvidas").getByText("Painel → Equipe"),
  ).toBeVisible();
});

test("alterna entre os temas claro e escuro", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.getByRole("button", { name: "Alternar tema" }).first().click();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("abre o menu público no celular e permite testar prévia do painel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(
    page.getByRole("link", { name: "Criar perfil" }),
  ).toHaveAttribute("href", "/cadastro");

  await page.getByRole("button", { name: "Abrir menu" }).click();
  const dialogMenu = page.getByRole("dialog");
  await expect(dialogMenu).toBeVisible();
  await expect(
    dialogMenu.getByRole("link", { name: "Como funciona" }),
  ).toHaveAttribute("href", "/#jornada");
  await expect(
    dialogMenu.getByRole("link", { name: "Dúvidas" }),
  ).toHaveAttribute("href", "/#duvidas");
  await page.keyboard.press("Escape");

  const previaMobile = page.locator(".home-painel-mobile-vivo");
  await previaMobile.scrollIntoViewIfNeeded();
  await previaMobile.getByRole("button", { name: "Confirmar" }).click();
  await expect(
    previaMobile.getByText("Reserva confirmada (prévia interativa)"),
  ).toBeVisible();
  await previaMobile.getByRole("button", { name: "Restaurar prévia" }).click();
  await expect(previaMobile.getByText("Rafael Nunes")).toBeVisible();
});

test("mantém os filtros do diretório na URL", async ({ page }) => {
  await page.goto("/profissionais");
  await page.getByLabel("Nome da barbearia ou salão").fill("Joana");
  await page.getByLabel("Cidade").fill("Maceió");
  await page.getByLabel("Tipo de negócio").selectOption("BARBEARIA");

  await expect
    .poll(() => {
      const url = new URL(page.url());
      return {
        busca: url.searchParams.get("busca"),
        cidade: url.searchParams.get("cidade"),
        categoria: url.searchParams.get("categoria"),
      };
    })
    .toEqual({ busca: "Joana", cidade: "Maceió", categoria: "BARBEARIA" });
});
