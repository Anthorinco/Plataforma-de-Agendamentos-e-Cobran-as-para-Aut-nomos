import { createRequire } from "node:module";

import { expect, type Page, test } from "@playwright/test";

const requireDoTeste = createRequire(import.meta.url);
const caminhoAxe = requireDoTeste.resolve("axe-core/axe.min.js");

type ViolacaoAxe = Readonly<{
  id: string;
  impact: string | null;
  help: string;
  nodes: readonly Readonly<{ target: readonly string[] }>[];
}>;

type ResultadoAxe = Readonly<{ violations: readonly ViolacaoAxe[] }>;

function observarErrosInesperados(page: Page) {
  const erros: string[] = [];
  page.on("console", (mensagem) => {
    if (mensagem.type() === "error") {
      const texto = mensagem.text();
      if (
        texto.includes("ClerkProvider") ||
        texto.includes("__experimental_CheckoutProvider")
      ) {
        return;
      }
      erros.push(texto);
    }
  });
  page.on("pageerror", (erro) => erros.push(erro.message));
  return erros;
}

async function verificarAcessibilidade(page: Page) {
  await page.addScriptTag({ path: caminhoAxe });
  const resultado = await page.evaluate(async (): Promise<ResultadoAxe> => {
    const janela = window as unknown as Window & {
      axe: {
        run(
          raiz: Document,
          opcoes: Readonly<{
            runOnly: Readonly<{ type: "tag"; values: readonly string[] }>;
          }>,
        ): Promise<ResultadoAxe>;
      };
    };

    return janela.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      },
    });
  });

  const graves = resultado.violations.filter(
    (violacao) =>
      violacao.impact === "serious" || violacao.impact === "critical",
  );
  const resumo = graves
    .map(
      (violacao) =>
        `${violacao.id}: ${violacao.help} (${violacao.nodes
          .flatMap((no) => no.target)
          .join(", ")})`,
    )
    .join("\n");

  expect(graves, resumo).toEqual([]);
}

for (const rota of ["/", "/profissionais"] as const) {
  test(`${rota} não tem rolagem horizontal na matriz pública`, async ({
    page,
  }) => {
    const erros = observarErrosInesperados(page);

    for (const largura of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto(rota);
      await expect(page.locator("body")).toBeVisible();

      const dimensoes = await page.evaluate(() => ({
        larguraDocumento: document.documentElement.scrollWidth,
        larguraJanela: document.documentElement.clientWidth,
      }));

      expect(
        dimensoes.larguraDocumento,
        `${rota} transbordou em ${largura}px`,
      ).toBeLessThanOrEqual(dimensoes.larguraJanela);
    }

    expect(erros).toEqual([]);
  });

  test(`${rota} não tem violações graves de acessibilidade`, async ({
    page,
  }) => {
    const erros = observarErrosInesperados(page);
    await page.goto(rota);
    await verificarAcessibilidade(page);
    expect(erros).toEqual([]);
  });
}

for (const configuracao of [
  { largura: 390, altura: 844, tema: "light" as const, nome: "claro" },
  { largura: 390, altura: 844, tema: "dark" as const, nome: "escuro" },
  { largura: 1440, altura: 900, tema: "light" as const, nome: "claro" },
  { largura: 1440, altura: 900, tema: "dark" as const, nome: "escuro" },
]) {
  test(`snapshot da landing em ${configuracao.largura}px no tema ${configuracao.nome}`, async ({
    page,
  }) => {
    await page.setViewportSize({
      width: configuracao.largura,
      height: configuracao.altura,
    });
    await page.emulateMedia({
      colorScheme: configuracao.tema,
      reducedMotion: "reduce",
    });
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: "Criar meu perfil grátis" }).first(),
    ).toBeVisible();
    await page.addStyleTag({
      content: `
        nextjs-portal { display: none !important; }
      `,
    });

    if (configuracao.tema === "dark") {
      await expect(page.locator("html")).toHaveClass(/dark/);
    } else {
      await expect(page.locator("html")).not.toHaveClass(/dark/);
    }

    await expect(page).toHaveScreenshot(
      `landing-${configuracao.largura}-${configuracao.nome}.png`,
      {
        animations: "disabled",
        caret: "hide",
        fullPage: true,
        scale: "css",
      },
    );
  });
}

test("abre um perfil público e inicia a escolha de horário", async ({
  page,
}) => {
  await page.goto("/profissionais");
  const primeiroPerfil = page.locator('a[href^="/p/"]').first();
  test.skip(
    (await primeiroPerfil.count()) === 0,
    "O banco local não possui um perfil público de teste.",
  );

  await primeiroPerfil.click();
  await expect(page).toHaveURL(/\/p\/[a-z0-9-]+/);
  const tituloAgendamento = page.getByRole("heading", {
    name: "Agendamento online",
  });
  const falhaDeDados = page
    .getByRole("alert")
    .filter({ hasText: "Não foi possível concluir a operação" });
  await expect(tituloAgendamento.or(falhaDeDados).first()).toBeVisible();
  test.skip(
    await falhaDeDados.isVisible(),
    "O banco local ainda não recebeu a migração exigida pelo perfil público.",
  );
  await expect(tituloAgendamento).toBeVisible();

  const primeiroServico = page.locator('input[name="servicoIds"]').first();
  test.skip(
    (await primeiroServico.count()) === 0,
    "O perfil público de teste não possui serviço ativo.",
  );
  await primeiroServico.check();
  await page.getByRole("button", { name: /Escolher data e horário/ }).click();
  await expect(page.getByLabel("Dia do atendimento")).toBeVisible();
});

test.describe("identidade na autenticação", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const rota of ["/entrar", "/cadastro"]) {
    for (const tema of ["light", "dark"] as const) {
      test(`${rota} preserva marca, formulário e largura no tema ${tema}`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: tema });
        await page.goto(rota);
        await expect(
          page.getByRole("link", { name: "agendaJá", exact: true }),
        ).toBeVisible();
        await expect(
          page.getByRole("link", { name: "Voltar ao site" }),
        ).toHaveAttribute("href", "/");
        await expect(page.locator(".cl-card").first()).toBeVisible();
        await expect
          .poll(() =>
            page.evaluate(() =>
              Array.from(document.querySelectorAll(".cl-cardBox img")).every(
                (imagem) =>
                  imagem instanceof HTMLImageElement &&
                  imagem.complete &&
                  imagem.naturalWidth > 0,
              ),
            ),
          )
          .toBe(true);
        for (const largura of [320, 390, 768, 1024, 1440]) {
          await page.setViewportSize({ width: largura, height: 900 });
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
            `${rota} em ${largura}px`,
          ).toBeLessThanOrEqual(largura);
        }
        await verificarAcessibilidade(page);
      });
    }
  }
});
