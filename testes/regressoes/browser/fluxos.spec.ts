import { createServer, type Server } from "node:http";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { rolldown } from "rolldown";
import { test, expect, type Page } from "@playwright/test";
import type {} from "./fronteiras";

let servidor: Server;
let origem: string;
test.beforeAll(async () => {
  const raiz = fileURLToPath(new URL("../../../", import.meta.url));
  const fronteiras = resolve(raiz, "testes/regressoes/browser/fronteiras.tsx");
  const substituicoes = new Map([
    ["next/navigation", fronteiras], ["next/script", fronteiras],
    ["next/link", resolve(raiz, "testes/regressoes/browser/link.tsx")],
    ["@/modulos/agenda/acoes", fronteiras],
    ["@/componentes/publico/cabecalho-publico", fronteiras], ["@/componentes/publico/rodape-publico", fronteiras],
  ]);
  const bundle = await rolldown({
    input: resolve(raiz, "testes/regressoes/browser/fixture.tsx"), platform: "browser",
    transform: { jsx: "react-jsx", define: { "process.env.NODE_ENV": '"development"', "process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID": '"G-TESTE"', "process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID": '"testcase"' } },
    plugins: [{ name: "fronteiras-de-teste", resolveId(id) {
      if (substituicoes.has(id)) return substituicoes.get(id);
      if (id.startsWith("@/")) return this.resolve(resolve(raiz, "src", id.slice(2)), undefined, { skipSelf: true });
    } }],
    onwarn(warning, warn) { if (warning.code !== "MODULE_LEVEL_DIRECTIVE") warn(warning); },
  });
  const { output } = await bundle.generate({ format: "iife" });
  await bundle.close();
  const codigo = output.find((item) => item.type === "chunk")!.code;
  servidor = createServer((req, res) => {
    res.setHeader("content-type", req.url === "/fixture.js" ? "application/javascript" : "text/html; charset=utf-8");
    res.end(req.url === "/fixture.js" ? codigo : '<!doctype html><html><body><div id="root"></div><script src="/fixture.js"></script></body></html>');
  });
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const endereco = servidor.address();
  if (!endereco || typeof endereco === "string") throw new Error("Servidor local indisponível");
  origem = `http://127.0.0.1:${endereco.port}`;
});
test.afterAll(async () => { if (servidor) await new Promise<void>((resolve, reject) => servidor.close((erro) => erro ? reject(erro) : resolve())); });
test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => new URL(route.request().url()).origin === origem ? route.continue() : route.abort());
});

async function abrirFormulario(page: Page) {
  await page.clock.setFixedTime(new Date("2026-10-24T12:00:00Z"));
  await page.goto(`${origem}/formulario`);
  await page.getByRole("checkbox", { name: /Corte/ }).check();
  await page.getByRole("button", { name: "Ver datas e horários" }).click();
  await page.getByRole("button", { name: "17:00", exact: true }).click();
  await page.getByRole("button", { name: "Preencher meus dados" }).click();
}
async function preencher(page: Page) {
  await page.getByLabel("Seu nome completo").fill("Ana Silva");
  await page.getByLabel("Seu WhatsApp (com DDD)", { exact: true }).fill("79999999999");
  await page.getByLabel("Seu e-mail", { exact: true }).fill("ana@example.invalid");
  await page.getByLabel("Algum recado", { exact: false }).fill("Preserve esta observação");
  // O provedor injeta este input; o teste verifica o repasse sem resolver captcha real.
  await page.locator("form").evaluate((form) => {
    const input = document.createElement("input"); input.type = "hidden"; input.name = "cf-turnstile-response"; input.value = "token-captcha-sintetico"; form.append(input);
  });
}
for (const modo of ["logico", "rede"] as const) {
  test(`formulário preserva todos os campos após falha ${modo}`, async ({ page }) => {
    await abrirFormulario(page); await preencher(page);
    await page.evaluate((valor) => { window.regressao.modo = valor; }, modo);
    await page.getByLabel("Seu e-mail", { exact: true }).press("Enter");
    await expect(page.getByText("Não foi possível concluir o agendamento", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Seu nome completo")).toHaveValue("Ana Silva");
    await expect(page.getByLabel("Seu e-mail", { exact: true })).toHaveValue("ana@example.invalid");
    await expect(page.getByLabel("Seu WhatsApp (com DDD)", { exact: true })).toHaveValue("(79) 99999-9999");
    await expect(page.getByLabel("Algum recado", { exact: false })).toHaveValue("Preserve esta observação");
    await expect(page.getByRole("button", { name: "Solicitar agendamento", exact: true })).toBeEnabled();
    if (modo === "logico") await expect(page.getByLabel("Seu nome completo")).toBeFocused();
    expect(await page.evaluate(() => window.regressao.chamadas)).toMatchObject([{ cliente: { nome: "Ana Silva", email: "ana@example.invalid", telefoneWhatsapp: "5579999999999" }, observacoes: "Preserve esta observação", tokenTurnstile: "token-captcha-sintetico" }]);
  });
}
test("validação nativa impede envio vazio; pendência impede duplicidade e sucesso navega", async ({ page }) => {
  await abrirFormulario(page);
  await page.getByRole("button", { name: "Solicitar agendamento", exact: true }).click();
  expect(await page.evaluate(() => window.regressao.chamadas.length)).toBe(0);
  await preencher(page);
  await page.evaluate(() => { window.regressao.modo = "pendente"; });
  await page.getByRole("button", { name: "Solicitar agendamento", exact: true }).click();
  await expect(page.getByRole("button", { name: "Enviando solicitação…" })).toBeDisabled();
  expect(await page.evaluate(() => window.regressao.chamadas.length)).toBe(1);
  await page.evaluate(() => { window.regressao.modo = "sucesso"; window.regressao.concluir(); });
  await expect.poll(() => page.evaluate(() => window.regressao.navegacao)).toBe("/reserva/token-de-teste");
});

test("botão de erro público executa a nova tentativa", async ({ page }) => {
  await page.goto(`${origem}/erro`);
  await page.getByRole("button", { name: "Tentar novamente", exact: true }).click();
  expect(await page.evaluate(() => window.regressao.navegacao)).toBe("tentou-novamente");
});
const chave = "agendaja.analyticsConsent.v1";
const tags = (page: Page) => page.locator('script[id="ga-config"], script[id="clarity-config"], script[data-script-src*="googletagmanager"]');
test("métricas exigem opt-in e saem da memória em navegação para agendamento", async ({ page }) => {
  await page.goto(origem);
  await expect(page.getByRole("region", { name: "Preferências de métricas" })).toBeVisible();
  await expect(tags(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Aceitar métricas", exact: true }).click();
  await expect(tags(page)).toHaveCount(3);
  await page.evaluate(() => { (window as Window & { marcadorDocumento?: string }).marcadorDocumento = "anterior"; });
  await page.getByRole("link", { name: "Agendar", exact: true }).click();
  await expect(page).toHaveURL(`${origem}/p/studio`);
  await expect(tags(page)).toHaveCount(0);
  expect(await page.evaluate(() => "marcadorDocumento" in window)).toBe(false);
});
for (const rota of ["/p/studio", "/reserva/token", "/painel", "/entrar", "/cadastro", "/?email=dado-sensivel"]) {
  test(`métricas ausentes em ${rota} mesmo com consentimento salvo`, async ({ page }) => {
    await page.addInitScript((chave) => localStorage.setItem(chave, "accepted"), chave);
    await page.goto(origem + rota);
    await expect(page.getByRole("button", { name: "Preferências de métricas", exact: true })).toBeVisible();
    // Aguarda o efeito de leitura do consentimento antes de verificar a ausência.
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(tags(page)).toHaveCount(0);
  });
}
test("revogação persiste, limpa cookies analíticos e recarrega preservando cookie funcional", async ({ page, context }) => {
  await page.goto(origem);
  await page.getByRole("button", { name: "Aceitar métricas", exact: true }).click();
  await expect(tags(page)).toHaveCount(3);
  await context.addCookies(["_ga", "_clck", "sessao-funcional"].map((name) => ({ name, value: "sintetico", url: origem })));
  await page.evaluate(() => {
    const chamadas: unknown[][] = [];
    (window as Window & { clarity?: (...args: unknown[]) => void }).clarity = (...args) => { chamadas.push(args); localStorage.setItem("revogacoes-sinteticas", JSON.stringify(chamadas)); };
  });
  await page.evaluate(() => { (window as Window & { marcadorDocumento?: string }).marcadorDocumento = "anterior"; });
  await page.getByRole("button", { name: "Preferências de métricas", exact: true }).click();
  await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: "Recusar métricas", exact: true }).click()]);
  expect(await page.evaluate((chave) => localStorage.getItem(chave), chave)).toBe("rejected");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("revogacoes-sinteticas") ?? "[]"))).toEqual([["consentv2", { ad_Storage: "denied", analytics_Storage: "denied" }], ["consent", false]]);
  await expect(tags(page)).toHaveCount(0);
  const cookies = (await context.cookies()).map(({ name }) => name);
  expect(cookies).not.toContain("_ga"); expect(cookies).not.toContain("_clck"); expect(cookies).toContain("sessao-funcional");
  expect(await page.evaluate(() => "marcadorDocumento" in window)).toBe(false);
});
