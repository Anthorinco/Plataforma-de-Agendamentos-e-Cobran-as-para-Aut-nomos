"use client";

import { DownloadIcon, SmartphoneIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/componentes/ui/button";

type EventoInstalacao = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalacao | null>(null);
  const [jaInstalado, setJaInstalado] = useState(false);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as { standalone?: boolean }).standalone === true)
    ) {
      setJaInstalado(true);
      return;
    }

    const aoInstalar = (novoEvento: Event) => {
      novoEvento.preventDefault();
      setEvento(novoEvento as EventoInstalacao);
    };
    const aoConcluir = () => {
      setEvento(null);
      setJaInstalado(true);
    };
    window.addEventListener("beforeinstallprompt", aoInstalar);
    window.addEventListener("appinstalled", aoConcluir);
    return () => {
      window.removeEventListener("beforeinstallprompt", aoInstalar);
      window.removeEventListener("appinstalled", aoConcluir);
    };
  }, []);

  if (jaInstalado) return null;

  return (
    <div className="instalar-app mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm">
      <div className="flex items-center gap-2">
        <SmartphoneIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
        <p className="text-foreground">
          Instale o agendaJá no seu celular para acessar sua agenda com um toque.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button asChild size="sm" variant="ghost" className="text-xs font-medium">
          <Link href="/painel/instalar">
            Ver tutorial (iOS &amp; Android)
          </Link>
        </Button>
        {evento ? (
          <Button
            size="sm"
            variant="outline"
            className="font-semibold gap-1.5"
            onClick={async () => {
              await evento.prompt();
              await evento.userChoice;
              setEvento(null);
            }}
          >
            <DownloadIcon className="size-3.5" aria-hidden="true" /> Instalar
          </Button>
        ) : null}
      </div>
    </div>
  );
}
