"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Conteúdo continua visível sem JavaScript; o observador apenas acrescenta movimento. */
export function MovimentoHome({ children, className }: Readonly<{ children: ReactNode; className?: string }>) {
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const elemento = raiz.current;
    if (!elemento) return;

    const preferencia = window.matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement;
    const comportamentoAnterior = html.dataset.scrollBehavior;
    let observador: IntersectionObserver | undefined;

    function configurar() {
      observador?.disconnect();
      html.dataset.scrollBehavior = preferencia.matches ? "auto" : "smooth";
      if (preferencia.matches || !elemento || !("IntersectionObserver" in window)) return;

      observador = new IntersectionObserver((entradas) => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue;
          entrada.target.setAttribute("data-revelado", "true");
          observador?.unobserve(entrada.target);
        }
      }, { threshold: 0.12 });

      elemento.querySelectorAll("[data-revelar]:not([data-revelado])").forEach((alvo) => {
        observador?.observe(alvo);
      });
    }

    configurar();
    preferencia.addEventListener("change", configurar);
    return () => {
      observador?.disconnect();
      preferencia.removeEventListener("change", configurar);
      if (comportamentoAnterior === undefined) delete html.dataset.scrollBehavior;
      else html.dataset.scrollBehavior = comportamentoAnterior;
    };
  }, []);

  return <div ref={raiz} className={className} data-home-motion>{children}</div>;
}
