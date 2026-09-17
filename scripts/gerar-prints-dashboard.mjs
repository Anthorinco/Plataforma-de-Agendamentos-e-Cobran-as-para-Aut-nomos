/**
 * NOTA DE DESIGN (Review 4):
 * Este script gera as imagens da interface do painel (dashboard-claro-v3.webp e dashboard-escuro-v3.webp).
 * Ele reproduz fielmente a rota `/painel`, incluindo o LayoutPainel com a barra lateral de navegação
 * (NavegacaoPainel), o cabeçalho com ação para perfil público, o bloco de reservas pendentes no topo,
 * os próximos atendimentos confirmados e o resumo financeiro dos próximos 7 dias.
 *
 * As capturas v2 anteriores (dashboard-claro-v2.webp e dashboard-escuro-v2.webp) permanecem preservadas.
 * A legenda na landing explicita o caráter demonstrativo dos dados consentidos.
 */
import fs from "fs";
import path from "path";
import { chromium } from "@playwright/test";

const cssDir = path.resolve(process.cwd(), ".next/static/css");
const cssFiles = fs.readdirSync(cssDir).filter((f) => f.endsWith(".css"));
if (cssFiles.length === 0) {
  throw new Error("Nenhum arquivo CSS encontrado em .next/static/css");
}
const cssContent = fs.readFileSync(path.join(cssDir, cssFiles[0]), "utf-8");

const logoLightBase64 = fs.readFileSync(path.resolve(process.cwd(), "public/logo-light-v2.png")).toString("base64");
const logoDarkBase64 = fs.readFileSync(path.resolve(process.cwd(), "public/logo-dark-v2.png")).toString("base64");

function buildDashboardHtml(isDark) {
  const logoSrc = isDark ? `data:image/png;base64,${logoDarkBase64}` : `data:image/png;base64,${logoLightBase64}`;

  return `<!DOCTYPE html>
<html lang="pt-BR" class="${isDark ? "dark" : ""}">
<head>
  <meta charset="utf-8">
  <style>
    ${cssContent}
    body {
      margin: 0;
      padding: 0;
      font-family: var(--font-corpo, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
      background-color: var(--background);
      color: var(--foreground);
    }
    svg {
      display: inline-block;
      vertical-align: middle;
    }
  </style>
</head>
<body class="bg-background text-foreground antialiased min-h-screen">
  <div class="flex min-h-screen">
    <!-- NAVEGAÇÃO LATERAL (NavegacaoPainel) -->
    <aside class="w-60 shrink-0 border-r bg-card px-4 py-5 flex flex-col justify-between" style="width: 240px;">
      <div>
        <div class="inline-flex min-h-11 items-center gap-2.5 rounded-lg font-display font-bold tracking-tight text-foreground">
          <img src="${logoSrc}" alt="" width="28" height="28" style="width: 28px; height: 28px;" class="shrink-0" />
          <span class="text-lg font-extrabold tracking-tight text-foreground" aria-hidden="true">
            agenda<span class="text-primary">Já</span>
          </span>
        </div>

        <nav class="mt-7 grid gap-1" aria-label="Painel">
          <div class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium bg-primary text-primary-foreground">
            <svg width="16" height="16" style="width: 16px; height: 16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"/></svg>
            <span>Início</span>
          </div>
          <div class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground">
            <svg width="16" height="16" style="width: 16px; height: 16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.253 3v13.5A2.25 2.25 0 0 1 19.5 21H4.5A2.25 2.25 0 0 1 2.25 18.75V7.5A2.25 2.25 0 0 1 4.5 5.25h15M2.25 10.5h19.5"/></svg>
            <span>Agenda</span>
          </div>
          <div class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground">
            <svg width="16" height="16" style="width: 16px; height: 16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>
            <span>Serviços</span>
          </div>
          <div class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground">
            <svg width="16" height="16" style="width: 16px; height: 16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M18 20a6 6 0 0 0-12 0"/><circle cx="12" cy="10" r="4"/><circle cx="12" cy="12" r="10"/></svg>
            <span>Perfil</span>
          </div>
          <div class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground">
            <svg width="16" height="16" style="width: 16px; height: 16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>
            <span>Plano</span>
          </div>
        </nav>

        <div class="mt-4 flex items-center gap-3 border-t border-border/80 px-3 pt-4 text-sm font-medium text-muted-foreground">
          <svg width="16" height="16" style="width: 16px; height: 16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect width="7" height="7" x="14" y="3" rx="1"/><path d="M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3"/></svg>
          <span>Integrações opcionais</span>
        </div>
      </div>

      <div class="flex items-center justify-between border-t border-border/80 pt-4">
        <div class="flex items-center gap-2 text-xs font-medium text-foreground">
          <div class="size-7 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-[11px]" style="width: 28px; height: 28px;">MC</div>
          <span class="truncate font-semibold">Studio Marina</span>
        </div>
        <div class="rounded-md border p-1 text-muted-foreground">
          ${
            isDark
              ? `<svg width="14" height="14" style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"/></svg>`
              : `<svg width="14" height="14" style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`
          }
        </div>
      </div>
    </aside>

    <!-- ÁREA DE CONTEÚDO PRINCIPAL (LayoutPainel -> main#conteudo-principal) -->
    <main id="conteudo-principal" class="flex-1 min-w-0 bg-muted/20 px-7 py-6 lg:px-9 lg:py-7">
      <div class="mx-auto w-full max-w-4xl">
        <!-- 1. CABEÇALHO (CabecalhoPagina) -->
        <header class="flex flex-col gap-3 pb-5 sm:flex-row sm:items-center sm:justify-between border-b border-border/70">
          <div>
            <h1 class="font-display text-2xl font-bold tracking-tight sm:text-3xl text-foreground">
              Olá, Studio Marina Costa
            </h1>
            <p class="text-sm text-muted-foreground mt-0.5">
              Resolva reservas pendentes e acompanhe os atendimentos da semana.
            </p>
          </div>
          <div class="inline-flex items-center justify-center gap-2 rounded-md border border-input bg-card px-3.5 py-1.5 text-sm font-medium shadow-2xs text-foreground">
            <span>Ver perfil público</span>
            <svg width="16" height="16" style="width: 16px; height: 16px;" class="text-muted-foreground" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"/></svg>
          </div>
        </header>

        <!-- 2. PENDÊNCIAS DE CONFIRMAÇÃO NO TOPO (ReservasPendentes) -->
        <div class="mt-5 overflow-hidden rounded-xl border border-l-4 border-l-attention bg-card shadow-2xs">
          <div class="bg-attention-muted px-5 py-3.5">
            <h2 class="flex items-center gap-2 font-display text-sm font-semibold text-foreground sm:text-base">
              <svg width="18" height="18" style="width: 18px; height: 18px;" class="shrink-0 text-attention" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"/></svg>
              <span>Reservas aguardando sua confirmação (1)</span>
            </h2>
            <p class="text-xs text-muted-foreground mt-0.5">
              Pendências de todas as datas futuras, da mais próxima à mais distante.
            </p>
          </div>
          <div class="divide-y border-t border-border/70">
            <div class="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div class="min-w-0 space-y-0.5">
                <h3 class="font-semibold text-foreground text-sm sm:text-base">Rafael Nunes</h3>
                <p class="text-xs sm:text-sm font-medium text-foreground">21 de set. de 2026, 10:00</p>
                <p class="text-xs sm:text-sm text-muted-foreground">Consultoria individual · R$ 180,00</p>
              </div>
              <div class="flex shrink-0 gap-2">
                <div class="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-primary-foreground px-3.5 py-1.5 text-xs sm:text-sm font-medium shadow-2xs">
                  <svg width="14" height="14" style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5"/></svg>
                  <span>Confirmar</span>
                </div>
                <div class="inline-flex items-center justify-center gap-1.5 rounded-md border border-input bg-card px-3.5 py-1.5 text-xs sm:text-sm font-medium text-destructive shadow-2xs">
                  <svg width="14" height="14" style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12"/></svg>
                  <span>Recusar</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 3. PRÓXIMOS ATENDIMENTOS DA SEMANA -->
        <div class="mt-5 rounded-xl border bg-card text-card-foreground shadow-2xs">
          <div class="border-b border-border/70 px-5 py-3">
            <h3 class="font-semibold text-sm sm:text-base leading-none tracking-tight text-foreground">Próximos atendimentos</h3>
            <p class="text-xs text-muted-foreground mt-1">Sua semana de atendimentos.</p>
          </div>
          <div class="grid gap-0.5 p-2">
            <div class="flex items-center justify-between rounded-md border-b border-border/60 px-3 py-2.5 last:border-0">
              <div>
                <p class="font-semibold text-foreground text-sm">Marina Costa</p>
                <p class="text-xs text-muted-foreground mt-0.5">21 de set. de 2026, 14:00 · Design de sobrancelhas</p>
              </div>
              <span class="inline-flex items-center rounded-md border border-success/30 bg-success-muted px-2.5 py-0.5 text-xs font-semibold text-success">
                Confirmada
              </span>
            </div>
            <div class="flex items-center justify-between rounded-md px-3 py-2.5">
              <div>
                <p class="font-semibold text-foreground text-sm">Camila Rocha</p>
                <p class="text-xs text-muted-foreground mt-0.5">24 de set. de 2026, 15:30 · Sessão de acompanhamento</p>
              </div>
              <span class="inline-flex items-center rounded-md border border-success/30 bg-success-muted px-2.5 py-0.5 text-xs font-semibold text-success">
                Confirmada
              </span>
            </div>
          </div>
        </div>

        <!-- 4. RESUMO FINANCEIRO DOS PRÓXIMOS 7 DIAS -->
        <div class="mt-5">
          <section class="grid divide-y rounded-lg border bg-card shadow-2xs md:grid-cols-3 md:divide-x md:divide-y-0" aria-label="Resumo financeiro dos próximos 7 dias">
            <div class="grid gap-1 py-3 px-5">
              <div class="flex items-start justify-between">
                <div>
                  <p class="text-xs sm:text-sm font-semibold text-foreground">Recebido informado</p>
                  <p class="text-xs text-muted-foreground">Valores marcados como recebidos</p>
                </div>
                <svg width="18" height="18" style="width: 18px; height: 18px;" class="shrink-0 text-muted-foreground" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v12m-3-2.818.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"/></svg>
              </div>
              <p class="font-display text-xl sm:text-2xl font-bold tracking-tight text-foreground">R$ 115,00</p>
            </div>
            <div class="grid gap-1 py-3 px-5">
              <div class="flex items-start justify-between">
                <div>
                  <p class="text-xs sm:text-sm font-semibold text-foreground">Pagamento pendente</p>
                  <p class="text-xs text-muted-foreground">Aguardando sua conferência</p>
                </div>
                <svg width="18" height="18" style="width: 18px; height: 18px;" class="shrink-0 text-muted-foreground" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"/></svg>
              </div>
              <p class="font-display text-xl sm:text-2xl font-bold tracking-tight text-foreground">R$ 30,00</p>
            </div>
            <div class="grid gap-1 py-3 px-5">
              <div class="flex items-start justify-between">
                <div>
                  <p class="text-xs sm:text-sm font-semibold text-foreground">Previsto</p>
                  <p class="text-xs text-muted-foreground">A receber nos atendimentos</p>
                </div>
                <svg width="18" height="18" style="width: 18px; height: 18px;" class="shrink-0 text-muted-foreground" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.253 3v13.5A2.25 2.25 0 0 1 19.5 21H4.5A2.25 2.25 0 0 1 2.25 18.75V7.5A2.25 2.25 0 0 1 4.5 5.25h15M2.25 10.5h19.5"/></svg>
              </div>
              <p class="font-display text-xl sm:text-2xl font-bold tracking-tight text-foreground">R$ 205,00</p>
            </div>
          </section>
        </div>
      </div>
    </main>
  </div>
</body>
</html>`;
}

async function run() {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1200, height: 750 },
    deviceScaleFactor: 2,
  });

  // 1. Claro
  await page.setContent(buildDashboardHtml(false), { waitUntil: "networkidle" });
  await page.screenshot({
    path: path.resolve(process.cwd(), "public/prints/dashboard-claro-v3.webp"),
    type: "webp",
    quality: 92,
  });
  console.log("Gerado com sucesso: public/prints/dashboard-claro-v3.webp");

  // 2. Escuro
  await page.setContent(buildDashboardHtml(true), { waitUntil: "networkidle" });
  await page.screenshot({
    path: path.resolve(process.cwd(), "public/prints/dashboard-escuro-v3.webp"),
    type: "webp",
    quality: 92,
  });
  console.log("Gerado com sucesso: public/prints/dashboard-escuro-v3.webp");

  await browser.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
