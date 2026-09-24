import { ChevronLeftIcon, ChevronRightIcon, MessageCircleIcon } from "lucide-react";
import Link from "next/link";

import { formatarDataHora } from "@/compartilhado/formatacao";
import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { Button } from "@/componentes/ui/button";
import { Card, CardContent } from "@/componentes/ui/card";
import { listarClientesDoProfissional } from "@/modulos/clientes/consultas";
import { obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";

export const dynamic = "force-dynamic";

export default async function PaginaClientes({ searchParams }: Readonly<{ searchParams: Promise<{ pagina?: string }> }>) {
  const perfil = await obterMeuPerfilProfissionalAction();
  const contexto = resolverContextoPainel({ perfil });
  if (contexto.estado === "ERRO") return <ErroConteudo erro={contexto.erro} />;
  if (contexto.estado === "SEM_PERFIL") {
    return <><CabecalhoPagina titulo="Clientes" descricao="Acompanhe seus atendimentos." /><Card><CardContent><p className="text-sm">Crie seu perfil profissional para começar a receber reservas e ver seus clientes.</p><Button asChild className="mt-4"><Link href="/painel/perfil">Criar perfil</Link></Button></CardContent></Card></>;
  }
  const parametros = await searchParams;
  const solicitada = Number(parametros.pagina);
  const pagina = Number.isInteger(solicitada) && solicitada > 0 ? Math.min(solicitada, 10_000) : 1;
  const resultado = await listarClientesDoProfissional(pagina);

  return (
    <>
      <CabecalhoPagina titulo="Clientes" descricao="Histórico e notas privadas. Ativo significa reserva ou visita nos últimos 90 dias." />
      <Card className="gap-0 py-0">
        <CardContent className="divide-y px-0">
          {resultado.clientes.length === 0 ? <p className="px-5 py-10 text-sm text-muted-foreground">Nenhum cliente encontrado nesta página. Eles aparecerão após a primeira reserva.</p> : null}
          {resultado.clientes.map((cliente) => (
            <article key={cliente.telefone} className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-6">
              <div className="min-w-0">
                <Link href={`/painel/clientes/${cliente.id}`} className="font-semibold text-foreground underline-offset-4 hover:underline">{cliente.nome}</Link>
                <p className="mt-1 text-sm text-muted-foreground">{cliente.telefone} · {cliente.totalAtendimentos} {cliente.totalAtendimentos === 1 ? "atendimento" : "atendimentos"} concluídos</p>
                <p className="mt-1 text-xs text-muted-foreground">Última visita: {cliente.ultimaVisita ? formatarDataHora(cliente.ultimaVisita.toISOString(), resultado.fusoHorario) : "ainda não houve"} · {cliente.ativo ? "Ativo" : "Ausente"}</p>
                {cliente.observacoes ? <p className="mt-2 line-clamp-2 text-sm">{cliente.observacoes}</p> : null}
              </div>
              <Button asChild size="sm" variant="outline">
                <a href={`https://wa.me/${cliente.telefone}`} target="_blank" rel="noopener noreferrer" aria-label={`Conversar com ${cliente.nome} pelo WhatsApp`}><MessageCircleIcon aria-hidden="true" /> Conversar</a>
              </Button>
            </article>
          ))}
        </CardContent>
      </Card>
      <nav className="mt-5 flex justify-between" aria-label="Páginas de clientes">
        {pagina > 1 ? <Button asChild variant="outline" size="sm"><Link href={`/painel/clientes?pagina=${pagina - 1}`}><ChevronLeftIcon aria-hidden="true" /> Anterior</Link></Button> : <span />}
        {resultado.haProxima ? <Button asChild variant="outline" size="sm"><Link href={`/painel/clientes?pagina=${pagina + 1}`}>Próxima <ChevronRightIcon aria-hidden="true" /></Link></Button> : null}
      </nav>
    </>
  );
}
