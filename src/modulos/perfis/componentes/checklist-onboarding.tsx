"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";

import { Button } from "@/componentes/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/card";

const EVENTO_LINK_COPIADO = "agendaja-link-copiado";

function assinarMudanca(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(EVENTO_LINK_COPIADO, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(EVENTO_LINK_COPIADO, callback);
  };
}

export function ChecklistAtivacao({
  slug,
  perfilBasicoCompleto,
  possuiServico,
  possuiHorario,
  whatsappConectado,
}: Readonly<{
  slug: string;
  perfilBasicoCompleto: boolean;
  possuiServico: boolean;
  possuiHorario: boolean;
  whatsappConectado: boolean;
}>) {
  const chaveLink = `agendaja:perfil-copiado:${slug}`;
  const linkCopiado = useSyncExternalStore(assinarMudanca, () => {
    try {
      return localStorage.getItem(chaveLink) === "1";
    } catch {
      return false;
    }
  }, () => false);
  const etapas = [
    { titulo: "Perfil básico preenchido", pronto: perfilBasicoCompleto, href: "/painel/perfil" },
    { titulo: "Serviço cadastrado", pronto: possuiServico, href: "/painel/servicos" },
    { titulo: "Horários definidos", pronto: possuiHorario, href: "/painel/agenda" },
    { titulo: "Link do perfil copiado", pronto: linkCopiado, href: `/p/${slug}` },
  ];
  const concluidas = etapas.filter(({ pronto }) => pronto).length;

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(new URL(`/p/${slug}`, window.location.origin).toString());
      try {
        localStorage.setItem(chaveLink, "1");
        window.dispatchEvent(new Event(EVENTO_LINK_COPIADO));
      } catch { /* O link ainda foi copiado. */ }
      toast.success("Link copiado. Cole na bio do Instagram ou envie aos clientes.");
    } catch {
      toast.error("Não foi possível copiar. Abra seu perfil e copie o endereço.");
    }
  }

  if (concluidas === etapas.length && whatsappConectado) return null;

  return (
    <Card className="mb-6 gap-0">
      <CardHeader>
        <CardTitle className="font-display text-lg">Prepare sua agenda para receber clientes</CardTitle>
        <CardDescription>{concluidas} de {etapas.length} passos concluídos. WhatsApp é opcional.</CardDescription>
      </CardHeader>
      <CardContent>
        <progress className="mb-4 h-2 w-full accent-primary" value={concluidas} max={etapas.length} aria-label="Progresso de ativação" />
        <ul className="grid gap-2 sm:grid-cols-2">
          {etapas.map((etapa) => (
            <li key={etapa.titulo} className="flex items-center gap-2 text-sm">
              <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${etapa.pronto ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                {etapa.pronto ? <CheckIcon className="size-3" aria-hidden="true" /> : null}
              </span>
              <Link className="underline-offset-4 hover:underline" href={etapa.href}>{etapa.titulo}</Link>
            </li>
          ))}
          <li className="flex items-center gap-2 text-sm">
            <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${whatsappConectado ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
              {whatsappConectado ? <CheckIcon className="size-3" aria-hidden="true" /> : null}
            </span>
            <Link className="underline-offset-4 hover:underline" href="/painel/integracoes">WhatsApp integrado (opcional)</Link>
          </li>
        </ul>
        <Button className="mt-4" size="sm" variant="outline" onClick={copiarLink}>
          <CopyIcon aria-hidden="true" /> Copiar link para compartilhar
        </Button>
      </CardContent>
    </Card>
  );
}
