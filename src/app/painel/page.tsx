import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CalendarDaysIcon,
  CircleDollarSignIcon,
  Clock3Icon,
} from "lucide-react";
import Link from "next/link";

import { formatarDinheiro, formatarHora } from "@/compartilhado/formatacao";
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
  obterDesempenhoMensalAction,
} from "@/modulos/agenda/acoes";
import { obterIntervaloSemanaNoFuso } from "@/modulos/agenda/calendario";
import { ReservasPendentes } from "@/modulos/agenda/componentes/reservas-pendentes";
import { auth } from "@clerk/nextjs/server";

import { BadgeEstadoReserva } from "@/modulos/agenda/componentes/estado-reserva";
import { obterMinhaAssinaturaAction } from "@/modulos/assinaturas/acoes";
import { obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";
import { obterPrisma } from "@/compartilhado/prisma";
import { ChecklistAtivacao } from "@/modulos/perfis/componentes/checklist-onboarding";
import { InstalarApp } from "@/componentes/painel/instalar-app";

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
              Preencha as informações básicas para depois cadastrar serviços e
              horários.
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
  const pendenciasBasicas = ["NOME_PUBLICO", "CATEGORIA", "WHATSAPP", "CIDADE", "ESTADO"] as const;
  const intervaloSemana = obterIntervaloSemanaNoFuso(
    dadosPerfil.fusoHorario,
    new Date(),
  );
  const prisma = obterPrisma();
  const [agenda, assinatura, pendentes, ativacao, desempenho] = await Promise.all([
    listarMinhaAgendaAction({
      inicio: intervaloSemana.inicio.toISOString(),
      fim: intervaloSemana.fim.toISOString(),
      estados: [],
    }),
    obterMinhaAssinaturaAction(),
    listarMinhasReservasPendentesAction(),
    prisma.perfilProfissional?.findUnique
      ? prisma.perfilProfissional.findUnique({
          where: { id: dadosPerfil.id },
          select: {
            _count: { select: { servicos: { where: { ativo: true } }, janelasAtendimento: true } },
            integracaoWhatsApp: { select: { estado: true } },
          },
        })
      : Promise.resolve(null),
    obterDesempenhoMensalAction(),
  ]);
  const contexto = resolverContextoPainel({ perfil, assinatura });
  const proximas = agenda.sucesso ? agenda.dados.reservas.slice(0, 4) : [];
  const formatadorDia = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: dadosPerfil.fusoHorario,
  });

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
            {contexto.erro.mensagem} Os controles de alteração permanecem
            bloqueados nas páginas correspondentes.
          </AlertDescription>
        </Alert>
      ) : null}

      {contexto.estado === "PRONTO" && contexto.somenteLeitura ? (
        <Alert className="mb-6" variant="warning">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Painel em modo somente leitura</AlertTitle>
          <AlertDescription>
            Regularize seu plano para voltar a receber reservas e fazer
            alterações.{" "}
            <Link href="/painel/assinatura" className="font-semibold underline">
              Ver meu plano
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}

      <InstalarApp />
      {ativacao ? (
        <ChecklistAtivacao
          slug={dadosPerfil.slug}
          perfilBasicoCompleto={pendenciasBasicas.every((pendencia) => !dadosPerfil.pendencias.includes(pendencia))}
          possuiServico={ativacao._count.servicos > 0}
          possuiHorario={ativacao._count.janelasAtendimento > 0}
          whatsappConectado={ativacao.integracaoWhatsApp?.estado === "CONECTADA"}
        />
      ) : null}

      {pendentes.sucesso ? (
        <ReservasPendentes
          reservas={pendentes.dados}
          fusoHorario={dadosPerfil.fusoHorario}
          somenteLeitura={
            contexto.estado !== "PRONTO" || contexto.somenteLeitura
          }
        />
      ) : (
        <Alert className="mb-6" variant="destructive">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>
            Não foi possível carregar as reservas pendentes
          </AlertTitle>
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

      <Card className="mt-8 gap-0 overflow-hidden py-0">
        <CardHeader className="border-b px-4 py-4 sm:px-6">
          <CardTitle className="font-display text-lg">
            Próximos atendimentos
          </CardTitle>
          <CardDescription>
            Horário local, serviço e situação de cada reserva.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y px-2 sm:px-4">
          {agenda.sucesso && proximas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <p className="text-sm text-muted-foreground">
                Nenhum atendimento agendado para os próximos 7 dias.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/painel/agenda">
                    <CalendarDaysIcon className="size-4" aria-hidden="true" />
                    Consultar agenda completa
                  </Link>
                </Button>
                {dadosPerfil.slug ? (
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/p/${dadosPerfil.slug}`}>
                      Ver link de agendamentos
                      <ArrowRightIcon className="size-4" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
          {proximas.map((reserva) => (
            <Link
              href="/painel/agenda"
              key={reserva.id}
              className="group grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 px-2 py-4 transition-colors hover:bg-muted/50 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-5 sm:px-3"
            >
              <time dateTime={reserva.inicio} className="flex flex-col border-r pr-2 sm:pr-4">
                <span className="font-display text-xl font-semibold tabular-nums leading-none">
                  {formatarHora(reserva.inicio, dadosPerfil.fusoHorario)}
                </span>
                <span className="mt-1 text-xs text-muted-foreground">
                  {formatadorDia.format(new Date(reserva.inicio))}
                </span>
              </time>
              <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{reserva.cliente.nome}</p>
                  <p className="mt-0.5 break-words text-sm text-muted-foreground">
                    {reserva.servicos.map((item) => item.nome).join(", ")}
                  </p>
                </div>
                <span className="flex shrink-0 items-center gap-3">
                  <BadgeEstadoReserva estado={reserva.estado} />
                  <ArrowRightIcon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>
      <div className="mt-6">
        {agenda.sucesso ? (
          <section
            className="grid divide-y rounded-lg border bg-card md:grid-cols-3 md:divide-x md:divide-y-0"
            aria-label="Resumo financeiro dos próximos 7 dias"
          >
            {[
              {
                titulo: "Recebido informado",
                descricao: "Valores que você marcou como recebidos",
                valor: agenda.dados.valores.recebidosCentavos,
                Icone: CircleDollarSignIcon,
                cor: "text-muted-foreground",
              },
              {
                titulo: "Pagamento pendente",
                descricao: "Aguardando sua conferência",
                valor: agenda.dados.valores.pendentesCentavos,
                Icone: Clock3Icon,
                cor: "text-muted-foreground",
              },
              {
                titulo: "Previsto",
                descricao: "A receber nos atendimentos confirmados",
                valor: agenda.dados.valores.previstosCentavos,
                Icone: CalendarDaysIcon,
                cor: "text-muted-foreground",
              },
            ].map(({ titulo, descricao, valor, Icone, cor }) => (
              <div key={titulo} className="grid gap-2 py-5">
                <CardHeader className="flex items-start justify-between pb-1">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {titulo}
                    </p>
                    <CardDescription className="text-xs">
                      {descricao}
                    </CardDescription>
                  </div>
                  <Icone
                    className={`size-5 shrink-0 ${cor}`}
                    aria-hidden="true"
                  />
                </CardHeader>
                <CardContent>
                  <p className="font-display text-2xl font-bold">
                    {formatarDinheiro(valor)}
                  </p>
                </CardContent>
              </div>
            ))}
          </section>
        ) : (
          <Alert variant="destructive">
            <AlertTriangleIcon aria-hidden="true" />
            <AlertTitle>Não foi possível carregar a agenda</AlertTitle>
            <AlertDescription>{agenda.erro.mensagem}</AlertDescription>
          </Alert>
        )}
      </div>
      {desempenho.sucesso ? (
        <Card className="mt-6 gap-0">
          <CardHeader>
            <CardTitle className="font-display text-lg">Desempenho mensal</CardTitle>
            <CardDescription>Reservas de {new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${desempenho.dados.mes}-15T12:00:00Z`))}. Valores de serviços; recebimentos devem ser conferidos por você.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { titulo: "Serviços concluídos", valor: formatarDinheiro(desempenho.dados.valorConcluidoCentavos) },
              { titulo: "A receber em reservas confirmadas", valor: formatarDinheiro(desempenho.dados.aReceberCentavos) },
              { titulo: "Atendimentos concluídos", valor: String(desempenho.dados.atendimentosConcluidos) },
              { titulo: "Média por cliente atendido", valor: formatarDinheiro(desempenho.dados.ticketMedioPorClienteCentavos) },
              { titulo: "Serviço mais vendido", valor: desempenho.dados.servicoMaisVendido ?? "Ainda não há" },
            ].map(({ titulo, valor }) => (
              <div key={titulo} className="rounded-md border p-4">
                <p className="text-xs text-muted-foreground">{titulo}</p>
                <p className="mt-1 break-words font-display text-lg font-semibold">{valor}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : (
        <Alert className="mt-6" variant="destructive"><AlertTriangleIcon aria-hidden="true" /><AlertTitle>Relatório indisponível</AlertTitle><AlertDescription>{desempenho.erro.mensagem}</AlertDescription></Alert>
      )}
    </>
  );
}
