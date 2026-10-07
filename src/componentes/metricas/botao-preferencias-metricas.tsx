"use client";

export function BotaoPreferenciasMetricas() {
  return <button type="button" onClick={() => window.dispatchEvent(new Event("abrir-preferencias-metricas"))} className="min-h-11 text-left text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring">Preferências de métricas</button>;
}
