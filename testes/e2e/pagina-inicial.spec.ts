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
  await page.getByText("Veja a tela de plano", { exact: true }).click();
  await expect(
    page.getByRole("img", {
      name: /Plano mensal da agendaJá/i,
    }),
  ).toBeVisible();
  await expect(
    page
      .locator("#precos")
      .getByText(/R\$\s*29,99/)
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Criar meu perfil grátis" }).first(),
  ).toHaveAttribute("href", "/cadastro");
  await expect(
    page.getByRole("link", { name: "Ver como funciona" }),
  ).toHaveAttribute("href", "#jornada");

  const imagensClaras = page.locator('img[src*="-claro.png"]');
  await expect(imagensClaras).toHaveCount(5);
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
    page.getByRole("link", { name: "Profissionais" }),
  ).toHaveAttribute("href", "/profissionais");
});

test("mantém os filtros do diretório na URL", async ({ page }) => {
  await page.goto("/profissionais");
  await page.getByLabel("Nome ou perfil profissional").fill("Joana");
  await page.getByLabel("Cidade").fill("Maceió");
  await page.getByLabel("Categoria ou profissão").selectOption("TATUAGEM");

  await expect
    .poll(() => {
      const url = new URL(page.url());
      return {
        busca: url.searchParams.get("busca"),
        cidade: url.searchParams.get("cidade"),
        categoria: url.searchParams.get("categoria"),
      };
    })
    .toEqual({ busca: "Joana", cidade: "Maceió", categoria: "TATUAGEM" });
});
