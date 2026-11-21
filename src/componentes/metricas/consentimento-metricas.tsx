"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";

const rotas = new Set(["/", "/profissionais", "/contato", "/termos", "/reembolso", "/privacidade"]);
const chave = "agendaja.analyticsConsent.v1";
const ga = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
const clarity = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;
const titulos: Record<string, string> = {
  "/": "agendaJá",
  "/profissionais": "Barbearias e salões - agendaJá",
  "/contato": "Contato - agendaJá",
  "/termos": "Termos de Uso - agendaJá",
  "/reembolso": "Cancelamento e Reembolso - agendaJá",
  "/privacidade": "Política de Privacidade - agendaJá",
};

function permitida(path: string) {
  return rotas.has(path.replace(/\/$/, "") || "/");
}

function limparCookies() {
  const nomes = document.cookie.split("; ").map((item) => item.split("=")[0]);
  const partesDominio = location.hostname.split(".");
  const dominios = [
    undefined,
    ...partesDominio.slice(0, -1).map((_, indice) => `.${partesDominio.slice(indice).join(".")}`),
  ];
  for (const nome of nomes) {
    if (!/^(_ga(?:_|$)|_gid$|_gat(?:_|$)|_clck$|_clsk$|CLID$|ANONCHK$|MR$|MUID$|SM$)/.test(nome)) continue;
    for (const dominio of dominios) {
      document.cookie = `${nome}=; Max-Age=0; Path=/; SameSite=Lax${dominio ? `; Domain=${dominio}` : ""}`;
    }
  }
}

export function ConsentimentoMetricas() {
  const pathname = usePathname();
  const [escolha, setEscolha] = useState<"accepted" | "rejected" | null>(null);
  const [pronto, setPronto] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [gaPronto, setGaPronto] = useState(false);
  const ativa = permitida(pathname) && (!pronto || window.location.search === "");

  useEffect(() => {
    let salvo: string | null = null;
    try {
      salvo = localStorage.getItem(chave);
    } catch { /* storage indisponível */ }
    // A tag pode atualizar o cookie de sessão ao descarregar a página anterior.
    // Limpe também no documento novo, onde a escolha rejeitada impede a instalação.
    if (salvo === "rejected") limparCookies();
    queueMicrotask(() => {
      if (salvo === "accepted" || salvo === "rejected") setEscolha(salvo);
      else setAberto(true);
      setPronto(true);
    });
  }, []);

  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener("abrir-preferencias-metricas", abrir);
    return () => window.removeEventListener("abrir-preferencias-metricas", abrir);
  }, []);

  useEffect(() => {
    if (!ativa || escolha !== "accepted") return;
    // ponytail: uma navegação de documento encerra os scripts ao sair da lista fechada.
    const sair = (evento: MouseEvent) => {
      const link = (evento.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
      if (!link || evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey || link.target || link.hasAttribute("download")) return;
      const destino = new URL(link.href);
      if (destino.origin !== location.origin || (destino.pathname === location.pathname && destino.search === location.search)) return;
      evento.preventDefault();
      evento.stopPropagation();
      location.assign(destino.href);
    };
    document.addEventListener("click", sair, true);
    return () => document.removeEventListener("click", sair, true);
  }, [ativa, escolha]);

  useEffect(() => {
    if (!ativa || escolha !== "accepted" || !gaPronto) return;
    const gtag = (window as typeof window & { gtag?: (...args: unknown[]) => void }).gtag;
    gtag?.("event", "page_view", {
      send_to: ga,
      page_location: location.origin + pathname,
      page_title: titulos[pathname],
    });
  }, [ativa, escolha, gaPronto, pathname]);

  function decidir(valor: "accepted" | "rejected") {
    try { localStorage.setItem(chave, valor); } catch { /* storage indisponível */ }
    setAberto(false);
    if (valor === "rejected" && escolha === "accepted") {
      const clarityAtiva = (window as typeof window & { clarity?: (...args: unknown[]) => void }).clarity;
      clarityAtiva?.("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
      clarityAtiva?.("consent", false);
      limparCookies();
      location.reload();
      return;
    }
    setEscolha(valor);
  }

  if (!ativa || !pronto) return null;

  return <>
    {escolha === "accepted" && /^G-[A-Z0-9]+$/.test(ga ?? "") && <>
      <Script id="ga-config" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});gtag('config','${ga}',{send_page_view:false});`}</Script>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" onReady={() => setGaPronto(true)} />
    </>}
    {escolha === "accepted" && /^[a-z0-9]+$/i.test(clarity ?? "") && <Script id="clarity-config" strategy="lazyOnload">{`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,"clarity","script","${clarity}");window.clarity("consentv2",{ad_Storage:"denied",analytics_Storage:"granted"});`}</Script>}
    {aberto && (
      <section
        role="region"
        aria-label="Preferências de métricas"
        className="fixed inset-x-3 bottom-3 z-50 rounded-xl border bg-card/95 p-3.5 text-card-foreground shadow-popover backdrop-blur sm:left-auto sm:right-5 sm:bottom-5 sm:w-[25rem] sm:p-4"
      >
        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Usamos Google Analytics e Microsoft Clarity apenas para medir páginas
          institucionais, somente se você aceitar.{" "}
          <a
            href="/privacidade"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Saiba mais
          </a>
          .
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => decidir("accepted")}
            className="min-h-11 flex-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
          >
            Aceitar métricas
          </button>
          <button
            type="button"
            onClick={() => decidir("rejected")}
            className="min-h-11 flex-1 rounded-md border bg-background px-3 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
          >
            Recusar métricas
          </button>
        </div>
      </section>
    )}
  </>;
}
