import { ArrowLeftIcon, MessageCircleIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { formatarDataHora, formatarDinheiro } from "@/compartilhado/formatacao";
import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { Button } from "@/componentes/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/componentes/ui/card";
import { BadgeEstadoReserva } from "@/modulos/agenda/componentes/estado-reserva";
import { EditarObservacaoCliente } from "@/modulos/clientes/componentes/editar-observacao";
import { obterHistoricoCliente } from "@/modulos/clientes/consultas";

export const dynamic = "force-dynamic";

export default async function PaginaCliente({ params }: Readonly<{ params: Promise<{ reservaId: string }> }>) {
  const { reservaId } = await params;
  const cliente = await obterHistoricoCliente(reservaId);
  if (!cliente) notFound();
  const nome = cliente.reservas[0]?.clienteNome ?? "Cliente";

  return (
    <>
      <CabecalhoPagina titulo={nome} descricao="Histórico e anotações internas deste cliente." acao={<Button asChild size="sm" variant="outline"><Link href="/painel/clientes"><ArrowLeftIcon aria-hidden="true" /> Voltar</Link></Button>} />
      <div className="mb-5 flex flex-wrap items-center gap-3 text-sm">
        <span>{cliente.telefone}</span>
        <Button asChild size="sm" variant="outline"><a href={`https://wa.me/${cliente.telefone}`} target="_blank" rel="noopener noreferrer"><MessageCircleIcon aria-hidden="true" /> Conversar no WhatsApp</a></Button>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
        <Card>
          <CardHeader><CardTitle className="font-display text-lg">Reservas</CardTitle></CardHeader>
          <CardContent className="divide-y">
            {cliente.reservas.map((reserva) => (
              <div key={reserva.id} className="grid gap-2 py-4 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-2"><time dateTime={reserva.inicio.toISOString()} className="font-medium">{formatarDataHora(reserva.inicio.toISOString(), cliente.fusoHorario)}</time><BadgeEstadoReserva estado={reserva.estado} /></div>
                <p className="text-sm text-muted-foreground">{reserva.servicos.map(({ nome }) => nome).join(", ")} · {formatarDinheiro(reserva.precoTotalCentavos)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="font-display text-lg">Para lembrar no próximo atendimento</CardTitle></CardHeader>
          <CardContent><EditarObservacaoCliente reservaId={reservaId} inicial={cliente.observacoes} somenteLeitura={cliente.somenteLeitura} /></CardContent>
        </Card>
      </div>
    </>
  );
}
