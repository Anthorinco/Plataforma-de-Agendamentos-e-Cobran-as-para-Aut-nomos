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
    const ponteiroFino = window.matchMedia("(hover: hover) and (pointer: fine)");
    const elementos = Array.from(
      raiz.querySelectorAll<HTMLElement>("[data-home-reveal]"),
    );
    const sequencias = Array.from(
      raiz.querySelectorAll<HTMLElement>(".home-sequencia"),
    );
    const palcos = Array.from(
      raiz.querySelectorAll<HTMLElement>("[data-home-palco]"),
    );
    let observador: IntersectionObserver | undefined;
    let quadroScroll = 0;

    // Atribui índice de cascata automaticamente para sequências
    sequencias.forEach((sequencia) => {
      const filhos = Array.from(
        sequencia.querySelectorAll<HTMLElement>(":scope > [data-home-reveal]"),
      );
      filhos.forEach((filho, indice) => {
        filho.style.setProperty("--home-indice", String(indice));
      });
    });

    function revelar(elemento: HTMLElement, imediato = false) {
      elemento.dataset.homeRevealState = imediato ? "instant" : "visible";
      observador?.unobserve(elemento);
    }

    function atualizarProgressoScroll() {
      quadroScroll = 0;
      if (!raiz || preferencia.matches) return;
      const limite =
        document.documentElement.scrollHeight - window.innerHeight;
      const progresso =
        limite > 0 ? Math.min(1, Math.max(0, window.scrollY / limite)) : 0;
      raiz.style.setProperty("--home-progresso", progresso.toFixed(4));
    }

    function aoRolarOuRedimensionar() {
      if (quadroScroll !== 0 || preferencia.matches) return;
      quadroScroll = window.requestAnimationFrame(atualizarProgressoScroll);
    }

    function prepararMovimento() {
      observador?.disconnect();

      if (preferencia.matches) {
        raiz?.style.setProperty("--home-progresso", "0");
        elementos.forEach((elemento) => revelar(elemento, true));
        return;
      }

      atualizarProgressoScroll();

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

    // Física espacial de ponteiro nos palcos interativos (desktop, 60fps via rAF)
    const limpezasPalcos: Array<() => void> = [];
    palcos.forEach((palco) => {
      let quadroPonteiro = 0;
      let ultimoX = 0;
      let ultimoY = 0;

      const aplicarPonteiro = () => {
        quadroPonteiro = 0;
        const ret = palco.getBoundingClientRect();
        if (ret.width <= 0 || ret.height <= 0) return;
        const relX = Math.min(1, Math.max(0, (ultimoX - ret.left) / ret.width));
        const relY = Math.min(1, Math.max(0, (ultimoY - ret.top) / ret.height));
        const normX = (relX - 0.5) * 2;
        const normY = (relY - 0.5) * 2;

        palco.style.setProperty("--palco-x", normX.toFixed(3));
        palco.style.setProperty("--palco-y", normY.toFixed(3));
        palco.style.setProperty("--spot-x", `${(relX * 100).toFixed(1)}%`);
        palco.style.setProperty("--spot-y", `${(relY * 100).toFixed(1)}%`);
      };

      const aoMover = (evento: PointerEvent) => {
        if (preferencia.matches || !ponteiroFino.matches) return;
        ultimoX = evento.clientX;
        ultimoY = evento.clientY;
        if (quadroPonteiro === 0) {
          quadroPonteiro = window.requestAnimationFrame(aplicarPonteiro);
        }
      };

      const aoSair = () => {
        if (quadroPonteiro !== 0) {
          window.cancelAnimationFrame(quadroPonteiro);
          quadroPonteiro = 0;
        }
        palco.style.setProperty("--palco-x", "0");
        palco.style.setProperty("--palco-y", "0");
        palco.style.setProperty("--spot-x", "50%");
        palco.style.setProperty("--spot-y", "50%");
      };

      palco.addEventListener("pointermove", aoMover, { passive: true });
      palco.addEventListener("pointerleave", aoSair, { passive: true });
      limpezasPalcos.push(() => {
        if (quadroPonteiro !== 0) window.cancelAnimationFrame(quadroPonteiro);
        palco.removeEventListener("pointermove", aoMover);
        palco.removeEventListener("pointerleave", aoSair);
      });
    });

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

    window.addEventListener("scroll", aoRolarOuRedimensionar, {
      passive: true,
    });
    window.addEventListener("resize", aoRolarOuRedimensionar, {
      passive: true,
    });
    preferencia.addEventListener("change", prepararMovimento);
    raiz.addEventListener("focusin", revelarAoFocar);

    return () => {
      if (tarefaInativa !== undefined) window.cancelIdleCallback(tarefaInativa);
      if (tarefaAdiada !== undefined) clearTimeout(tarefaAdiada);
      if (quadroScroll !== 0) window.cancelAnimationFrame(quadroScroll);
      limpezasPalcos.forEach((limpar) => limpar());
      observador?.disconnect();
      window.removeEventListener("scroll", aoRolarOuRedimensionar);
      window.removeEventListener("resize", aoRolarOuRedimensionar);
      preferencia.removeEventListener("change", prepararMovimento);
      raiz.removeEventListener("focusin", revelarAoFocar);
      elementos.forEach((elemento) => delete elemento.dataset.homeRevealState);
    };
  }, []);

  return (
    <div ref={raizRef} className={className} data-home-motion>
      <div
        aria-hidden="true"
        data-home-barra-progresso
        className="home-barra-progresso-topo pointer-events-none fixed inset-x-0 top-0 z-40 h-0.5 origin-left bg-primary"
      />
      {children}
    </div>
  );
}
