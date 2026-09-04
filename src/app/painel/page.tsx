import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CalendarDaysIcon,
  CircleDollarSignIcon,
  Clock3Icon,
} from "lucide-react";
import Link from "next/link";

import { formatarDataHora, formatarDinheiro } from "@/compartilhado/formatacao";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";
import {
  listarMinhaAgendaAction,
  listarMinhasReservasPendentesAction,
} from "@/modulos/agenda/acoes";
import { obterIntervaloSemanaNoFuso } from "@/modulos/agenda/calendario";
import { ReservasPendentes } from "@/modulos/agenda/componentes/reservas-pendentes";
import { auth } from "@clerk/nextjs/server";

import { BadgeEstadoReserva } from "@/modulos/agenda/componentes/estado-reserva";
import { obterMinhaAssinaturaAction } from "@/modulos/assinaturas/acoes";
import { obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";

export const dynamic = "force-dynamic";

export default async function PaginaInicialPainel() {
  await auth.protect();
  const perfil = await obterMeuPerfilProfissionalAction();
  const contextoInicial = resolverContextoPainel({ perfil });

  if (contextoInicial.estado === "ERRO") {
    return <ErroConteudo erro={contextoInicial.erro} />;
  }

  if (contextoInicial.estado === "SEM_PERFIL") {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-2xl">
              Vamos criar seu perfil profissional
            </CardTitle>
            <CardDescription>
              Preencha as informações básicas para depois cadastrar serviços e horários.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/painel/perfil">
                Começar agora
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const dadosPerfil = contextoInicial.perfil;
  const intervaloSemana = obterIntervaloSemanaNoFuso(
    dadosPerfil.fusoHorario,
    new Date(),
  );
  const [agenda, assinatura, pendentes] = await Promise.all([
    listarMinhaAgendaAction({
      inicio: intervaloSemana.inicio.toISOString(),
      fim: intervaloSemana.fim.toISOString(),
      estados: [],
    }),
    obterMinhaAssinaturaAction(),
    listarMinhasReservasPendentesAction(),
  ]);
  const contexto = resolverContextoPainel({ perfil, assinatura });
  const proximas = agenda.sucesso ? agenda.dados.reservas.slice(0, 4) : [];

  return (
    <>
      <CabecalhoPagina
        titulo={`Olá, ${dadosPerfil.nomePublico}`}
        descricao="Resolva reservas pendentes e acompanhe os atendimentos da semana."
        acao={
          <Button asChild variant="outline">
            <Link href={`/p/${dadosPerfil.slug}`}>
              Ver perfil público
              <ArrowRightIcon aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      {contexto.estado === "ERRO" && contexto.origem === "ASSINATURA" ? (
        <Alert className="mb-6" variant="destructive">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Não foi possível conferir a assinatura</AlertTitle>
          <AlertDescription>
            {contexto.erro.mensagem} Os controles de alteração permanecem bloqueados nas páginas correspondentes.
          </AlertDescription>
        </Alert>
      ) : null}

      {contexto.estado === "PRONTO" && contexto.somenteLeitura ? (
        <Alert className="mb-6" variant="destructive">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Painel em modo somente leitura</AlertTitle>
          <AlertDescription>
            Regularize seu plano para voltar a receber reservas e fazer alterações.
          </AlertDescription>
        </Alert>
      ) : null}

      {pendentes.sucesso ? (
        <ReservasPendentes
          reservas={pendentes.dados}
          fusoHorario={dadosPerfil.fusoHorario}
          somenteLeitura={contexto.estado !== "PRONTO" || contexto.somenteLeitura}
        />
      ) : (
        <Alert className="mb-6" variant="destructive">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Não foi possível carregar as reservas pendentes</AlertTitle>
          <AlertDescription>
            {pendentes.erro.mensagem} Recarregue a página para tentar novamente.
          </AlertDescription>
        </Alert>
      )}

      {dadosPerfil.pendencias.length ? (
        <Alert className="mb-6">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Seu perfil ainda não aparece no diretório</AlertTitle>
          <AlertDescription>
            Existem {dadosPerfil.pendencias.length} itens para concluir.{" "}
            <Link className="font-semibold underline" href="/painel/perfil">
              Ver pendências
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}

      {agenda.sucesso ? (
        <section
          className="grid gap-4 md:grid-cols-3"
          aria-label="Resumo financeiro dos próximos 7 dias"
        >
          {[
            {
              titulo: "Recebido informado",
              descricao: "Valores que você marcou como recebidos",
              valor: agenda.dados.valores.recebidosCentavos,
              Icone: CircleDollarSignIcon,
              cor: "text-emerald-600 dark:text-emerald-400",
            },
            {
              titulo: "Pagamento pendente",
              descricao: "Aguardando sua conferência",
              valor: agenda.dados.valores.pendentesCentavos,
              Icone: Clock3Icon,
              cor: "text-amber-600 dark:text-amber-400",
            },
            {
              titulo: "Previsto",
              descricao: "A receber nos atendimentos confirmados",
              valor: agenda.dados.valores.previstosCentavos,
              Icone: CalendarDaysIcon,
              cor: "text-blue-600 dark:text-blue-400",
            },
          ].map(({ titulo, descricao, valor, Icone, cor }) => (
            <Card key={titulo} className="gap-2">
              <CardHeader className="flex-row items-start justify-between pb-1">
                <div>
                  <p className="text-sm font-semibold text-foreground">{titulo}</p>
                  <CardDescription className="text-xs">{descricao}</CardDescription>
                </div>
                <Icone className={`size-5 shrink-0 ${cor}`} aria-hidden="true" />
              </CardHeader>
              <CardContent>
                <p className="font-display text-2xl font-bold">
                  {formatarDinheiro(valor)}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>
      ) : (
        <Alert variant="destructive">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Não foi possível carregar a agenda</AlertTitle>
          <AlertDescription>{agenda.erro.mensagem}</AlertDescription>
        </Alert>
      )}

      <Card className="mt-6">
        <CardHeader className="border-b">
          <CardTitle>Próximos atendimentos</CardTitle>
          <CardDescription>Reservas no intervalo consultado.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {agenda.sucesso && proximas.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum atendimento nos próximos 7 dias.
            </p>
          ) : null}
          {proximas.map((reserva) => (
            <Link
              href="/painel/agenda"
              key={reserva.id}
              className="flex flex-col gap-3 border-b py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-semibold">{reserva.cliente.nome}</p>
                <p className="text-sm text-muted-foreground">
                  {formatarDataHora(reserva.inicio, dadosPerfil.fusoHorario)} ·{" "}
                  {reserva.servicos.map((item) => item.nome).join(", ")}
                </p>
              </div>
              <BadgeEstadoReserva estado={reserva.estado} />
            </Link>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
