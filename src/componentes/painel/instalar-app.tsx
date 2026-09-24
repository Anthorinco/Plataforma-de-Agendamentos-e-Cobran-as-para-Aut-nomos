"use client";

import { DownloadIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/componentes/ui/button";

type EventoInstalacao = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalacao | null>(null);

  useEffect(() => {
    const aoInstalar = (novoEvento: Event) => {
      novoEvento.preventDefault();
      setEvento(novoEvento as EventoInstalacao);
    };
    const aoConcluir = () => setEvento(null);
    window.addEventListener("beforeinstallprompt", aoInstalar);
    window.addEventListener("appinstalled", aoConcluir);
    return () => {
      window.removeEventListener("beforeinstallprompt", aoInstalar);
      window.removeEventListener("appinstalled", aoConcluir);
    };
  }, []);

  return (
    <div className="instalar-app mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm">
      <p>Instale o agendaJá no celular para acessar sua agenda com um toque. {evento ? null : "Use a opção Adicionar à Tela de Início no menu do navegador."}</p>
      {evento ? <Button size="sm" variant="outline" onClick={async () => {
        await evento.prompt();
        await evento.userChoice;
        setEvento(null);
      }}>
        <DownloadIcon aria-hidden="true" /> Instalar
      </Button> : null}
    </div>
  );
}
