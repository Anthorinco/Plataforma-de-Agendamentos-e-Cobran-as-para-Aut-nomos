import { type SVGProps } from "react";

type LogoSimboloProps = SVGProps<SVGSVGElement> & {
  tamanho?: number;
  className?: string;
};

export function LogoSimbolo({
  tamanho = 32,
  className = "",
  ...props
}: LogoSimboloProps) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 transition-transform duration-200 group-hover:scale-105 ${className}`}
      aria-hidden="true"
      {...props}
    >
      <defs>
        {/* Gradiente do Calendário - Modo Claro */}
        <linearGradient
          id="agenda-cal-light"
          x1="14"
          y1="16"
          x2="86"
          y2="90"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>

        {/* Gradiente do Calendário - Modo Escuro */}
        <linearGradient
          id="agenda-cal-dark"
          x1="14"
          y1="16"
          x2="86"
          y2="90"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>

        {/* Gradiente do Check / Flecha - Modo Claro */}
        <linearGradient
          id="agenda-check-light"
          x1="20"
          y1="75"
          x2="88"
          y2="15"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="50%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>

        {/* Gradiente do Check / Flecha - Modo Escuro (Neon Glow) */}
        <linearGradient
          id="agenda-check-dark"
          x1="20"
          y1="75"
          x2="88"
          y2="15"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>

        {/* Efeito Glow para o Modo Escuro */}
        <filter id="agenda-glow-dark" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Alças superiores do calendário */}
      <rect
        x="27"
        y="8"
        width="8"
        height="12"
        rx="4"
        className="fill-[url(#agenda-cal-light)] dark:fill-[url(#agenda-cal-dark)]"
      />
      <rect
        x="65"
        y="8"
        width="8"
        height="12"
        rx="4"
        className="fill-[url(#agenda-cal-light)] dark:fill-[url(#agenda-cal-dark)]"
      />

      {/* Corpo principal do Calendário */}
      <rect
        x="14"
        y="16"
        width="72"
        height="72"
        rx="18"
        className="fill-[url(#agenda-cal-light)] dark:fill-[url(#agenda-cal-dark)] shadow-sm"
      />

      {/* Grade de dias / slots internos */}
      {/* Linha 1 */}
      <rect x="23" y="32" width="14" height="12" rx="3.5" fill="white" fillOpacity="0.28" />
      <rect x="43" y="32" width="14" height="12" rx="3.5" fill="white" fillOpacity="0.28" />
      <rect x="63" y="32" width="14" height="12" rx="3.5" fill="white" fillOpacity="0.28" />

      {/* Linha 2 */}
      <rect x="23" y="49" width="14" height="12" rx="3.5" fill="white" fillOpacity="0.28" />
      <rect x="43" y="49" width="14" height="12" rx="3.5" fill="white" fillOpacity="0.28" />
      <rect x="63" y="49" width="14" height="12" rx="3.5" fill="white" fillOpacity="0.28" />

      {/* Linha 3 */}
      <rect x="23" y="66" width="14" height="12" rx="3.5" fill="white" fillOpacity="0.28" />
      <rect x="43" y="66" width="14" height="12" rx="3.5" fill="white" fillOpacity="0.28" />
      <rect x="63" y="66" width="14" height="12" rx="3.5" fill="white" fillOpacity="0.28" />

      {/* Checkmark dinâmico com ponta de flecha ascendente */}
      {/* Sombra suave / contraste do traço */}
      <path
        d="M20 54 L38 72 L82 24 L86 16 L74 20 L38 58 L24 44 Z"
        fill="black"
        fillOpacity="0.12"
      />

      {/* Traço Principal do Checkmark */}
      <path
        d="M18 52 C16.5 50.5 16.5 48 18 46.5 C19.5 45 22 45 23.5 46.5 L37 60 L75 19 C76.5 17.5 79 17.5 80.5 19 L88 12 L87 26 L79 23 L76 26 Z"
        className="fill-[url(#agenda-check-light)] dark:fill-[url(#agenda-check-dark)]"
      />

      {/* Traço vetorizado nítido do Check-Flecha */}
      <path
        d="M18 53 L36 71 C37.5 72.5 40 72.5 41.5 71 L85 24"
        stroke="url(#agenda-check-light)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="dark:hidden"
      />
      <path
        d="M85 24 L69 22 M85 24 L83 40"
        stroke="url(#agenda-check-light)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="dark:hidden"
      />

      {/* Versão Dark com filtro luminoso */}
      <g className="hidden dark:inline">
        <path
          d="M18 53 L36 71 C37.5 72.5 40 72.5 41.5 71 L85 24"
          stroke="url(#agenda-check-dark)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#agenda-glow-dark)"
        />
        <path
          d="M85 24 L69 22 M85 24 L83 40"
          stroke="url(#agenda-check-dark)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#agenda-glow-dark)"
        />
      </g>
    </svg>
  );
}
