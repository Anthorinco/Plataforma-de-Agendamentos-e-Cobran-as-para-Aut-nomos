"use client";

import { useEffect, useRef, type ReactNode } from "react";

type MovimentoHomeProps = Readonly<{
  children: ReactNode;
  className?: string;
}>;

export function MovimentoHome({ children, className }: MovimentoHomeProps) {
  const raizRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const raiz = raizRef.current;
    if (!raiz || !("IntersectionObserver" in window)) return;

    const preferencia = window.matchMedia("(prefers-reduced-motion: reduce)");
    const elementos = Array.from(
      raiz.querySelectorAll<HTMLElement>("[data-home-reveal]"),
    );
    let observador: IntersectionObserver | undefined;

    function revelar(elemento: HTMLElement, imediato = false) {
      elemento.dataset.homeRevealState = imediato ? "instant" : "visible";
      observador?.unobserve(elemento);
    }

    function prepararMovimento() {
      observador?.disconnect();

      if (preferencia.matches) {
        elementos.forEach((elemento) => revelar(elemento, true));
        return;
      }

      observador = new IntersectionObserver(
        (entradas) => {
          entradas.forEach((entrada) => {
            if (entrada.isIntersecting) revelar(entrada.target as HTMLElement);
          });
        },
        { rootMargin: "0px 0px -48px 0px", threshold: 0.08 },
      );

      // Mede antes de alterar o DOM e preserva conteúdo já visto ou sob uma âncora.
      const posicoes = elementos.map((elemento) => ({
        elemento,
        retangulo: elemento.getBoundingClientRect(),
      }));

      posicoes.forEach(({ elemento, retangulo }) => {
        if (elemento.dataset.homeRevealState) return;

        if (retangulo.height === 0 || retangulo.top < window.innerHeight - 48) {
          revelar(elemento, true);
        } else {
          elemento.dataset.homeRevealState = "pending";
          observador?.observe(elemento);
        }
      });
    }

    // O foco por teclado torna o conteúdo visível sem esperar pela animação.
    function revelarAoFocar(evento: FocusEvent) {
      let elemento = evento.target instanceof HTMLElement ? evento.target : null;
      while (elemento && elemento !== raiz) {
        if (elemento.hasAttribute("data-home-reveal")) revelar(elemento, true);
        elemento = elemento.parentElement;
      }
    }

    // Prepara os reveals fora do trabalho prioritário de hidratação da home.
    let tarefaInativa: number | undefined;
    let tarefaAdiada: ReturnType<typeof setTimeout> | undefined;
    if ("requestIdleCallback" in window) {
      tarefaInativa = window.requestIdleCallback(prepararMovimento, {
        timeout: 1000,
      });
    } else {
      tarefaAdiada = setTimeout(prepararMovimento, 200);
    }
    preferencia.addEventListener("change", prepararMovimento);
    raiz.addEventListener("focusin", revelarAoFocar);

    return () => {
      if (tarefaInativa !== undefined) window.cancelIdleCallback(tarefaInativa);
      if (tarefaAdiada !== undefined) clearTimeout(tarefaAdiada);
      observador?.disconnect();
      preferencia.removeEventListener("change", prepararMovimento);
      raiz.removeEventListener("focusin", revelarAoFocar);
      elementos.forEach((elemento) => delete elemento.dataset.homeRevealState);
    };
  }, []);

  return (
    <div ref={raizRef} className={className} data-home-motion>
      {children}
    </div>
  );
}
