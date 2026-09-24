import { expect, test } from "@playwright/test";

test("conta a jornada do autônomo com telas reais do produto", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: /Sua agenda organizada/,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", {
      name: /Visão geral do painel da agendaJá/i,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /Agenda semanal da agendaJá/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", {
      name: /Reserva aguardando conferência do pagamento Pix/i,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", {
      name: /Serviços cadastrados na agendaJá/i,
    }),
  ).toBeVisible();
  await expect(
    page
      .locator("#precos")
      .getByText(/R\$\s*(29,99|39,90)/)
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Criar meu perfil grátis" }).first(),
  ).toHaveAttribute("href", "/cadastro");
  await expect(
    page.getByRole("link", { name: "Ver como funciona" }),
  ).toHaveAttribute("href", "#jornada");

  const imagensClaras = page.locator(
    'img[src*="-claro-v2.webp"], img[src*="-claro-v3.webp"]',
  );
  await expect(imagensClaras).toHaveCount(4);
  await imagensClaras.last().scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      imagensClaras.evaluateAll((imagens) =>
        imagens.every(
          (imagem) =>
            imagem instanceof HTMLImageElement &&
            imagem.complete &&
            imagem.naturalWidth > 0,
        ),
      ),
    )
    .toBe(true);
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
    page.getByRole("link", { name: "Barbearias e salões" }),
  ).toHaveAttribute("href", "/profissionais");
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
