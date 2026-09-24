"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/componentes/ui/button";
import { Label } from "@/componentes/ui/label";
import { Textarea } from "@/componentes/ui/textarea";
import { salvarObservacaoClienteAction } from "@/modulos/clientes/acoes";

export function EditarObservacaoCliente({ reservaId, inicial, somenteLeitura }: Readonly<{ reservaId: string; inicial: string; somenteLeitura: boolean }>) {
  const [observacoes, setObservacoes] = useState(inicial);
  const [salvo, setSalvo] = useState(inicial);
  const [pendente, iniciar] = useTransition();

  return (
    <form onSubmit={(evento) => {
      evento.preventDefault();
      iniciar(async () => {
        const resultado = await salvarObservacaoClienteAction({ reservaId, observacoes });
        if (resultado.sucesso) {
          setSalvo(resultado.dados.observacoes);
          toast.success("Observação salva apenas para você.");
        } else {
          toast.error(resultado.erro.mensagem);
        }
      });
    }} className="grid gap-3">
      <Label htmlFor="observacoes-cliente">Observações privadas</Label>
      <Textarea id="observacoes-cliente" value={observacoes} onChange={(evento) => setObservacoes(evento.target.value)} disabled={somenteLeitura} maxLength={1000} rows={4} placeholder="Preferências ou cuidados para os próximos atendimentos" />
      {somenteLeitura ? <p className="text-xs text-muted-foreground">Seu plano está em modo somente leitura.</p> : null}
      <Button className="justify-self-start" disabled={somenteLeitura || pendente || observacoes === salvo} size="sm" type="submit">
        {pendente ? "Salvando…" : "Salvar observação"}
      </Button>
    </form>
  );
}
