"use client";

import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleDollarSignIcon,
  Clock3Icon,
} from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { formatarDinheiro } from "@/compartilhado/formatacao";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/componentes/ui/card";
import { Skeleton } from "@/componentes/ui/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/componentes/ui/tabs";
import {
  decidirReservaAction,
  decidirSolicitacaoAlteracaoAction,
  listarMinhaAgendaAction,
  registrarResultadoAtendimentoAction,
} from "@/modulos/agenda/acoes";
import {
  adicionarDiasDataLocal,
  dataLocalParaUtc,
  obterIntervaloSemanaNoFuso,
} from "@/modulos/agenda/calendario";
import { normalizarAbaAgenda, type AbaAgenda } from "@/modulos/agenda/abas";
import { CartaoReserva } from "@/modulos/agenda/componentes/cartao-reserva";
import {
  DialogAcaoReserva,
  type AcaoReservaSelecionada,
} from "@/modulos/agenda/componentes/dialog-acao-reserva";
import { EditorBloqueios } from "@/modulos/agenda/componentes/editor-bloqueios";
import { EditorGrade } from "@/modulos/agenda/componentes/editor-grade";
import { configuracaoEstadoReserva } from "@/modulos/agenda/componentes/estado-reserva";
import type {
  BloqueioAgendaDTO,
  EstadoReserva,
  GradeSemanalDTO,
  ReservaDTO,
  ResumoAgendaDTO,
} from "@/modulos/agenda/contratos";
import { dataLocalDaData } from "@/modulos/agenda/regras";
import { obterAtalhoWhatsappAction } from "@/modulos/notificacoes/acoes";

const todosEstados = Object.keys(configuracaoEstadoReserva) as EstadoReserva[];

type AgendaProfissionalProps = Readonly<{
  membrosEquipe?: readonly Readonly<{ id: string; nome: string }>[];
  resumoInicial: ResumoAgendaDTO;
  gradeInicial: GradeSemanalDTO;
  bloqueiosIniciais: readonly BloqueioAgendaDTO[];
  inicioSemanaLocal: string;
  fusoHorario: string;
  somenteLeitura: boolean;
  abaInicial?: AbaAgenda;
}>;

export function AgendaProfissional({
  membrosEquipe = [],
  resumoInicial,
  gradeInicial,
  bloqueiosIniciais,
  inicioSemanaLocal,
  fusoHorario,
  somenteLeitura,
  abaInicial = "reservas",
}: AgendaProfissionalProps) {
  const [dataBase, setDataBase] = useState(inicioSemanaLocal);
  const [resumo, setResumo] = useState<ResumoAgendaDTO>(resumoInicial);
  const [estados, setEstados] = useState<EstadoReserva[]>([]);
  const [membroEquipeId, setMembroEquipeId] = useState("");
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
  const [carregandoAgenda, setCarregandoAgenda] = useState(false);
  const [acaoSelecionada, setAcaoSelecionada] =
    useState<AcaoReservaSelecionada | null>(null);
  const [agora, setAgora] = useState(() => new Date());
  const [abaAtiva, setAbaAtiva] = useState<AbaAgenda>(abaInicial);
  const [carregando, iniciarTransicao] = useTransition();
  const formatadorDiaSemana = useMemo(
    () =>
      new Intl.DateTimeFormat("pt-BR", {
        timeZone: "UTC",
        weekday: "short",
      }),
    [],
  );
  const formatadorDataCurta = useMemo(
    () =>
      new Intl.DateTimeFormat("pt-BR", {
        timeZone: "UTC",
        day: "numeric",
        month: "long",
      }),
    [],
  );
  const diasSemana = useMemo(
    () =>
      Array.from({ length: 7 }, (_, indice) =>
        adicionarDiasDataLocal(dataBase, indice),
      ),
    [dataBase],
  );
  const reservasPorDia = useMemo(() => {
    const agrupadas = new Map<string, ReservaDTO[]>();
    for (const reserva of resumo.reservas) {
      const dataLocal = dataLocalDaData(new Date(reserva.inicio), fusoHorario);
      const reservas = agrupadas.get(dataLocal) ?? [];
      reservas.push(reserva);
      agrupadas.set(dataLocal, reservas);
    }
    return agrupadas;
  }, [fusoHorario, resumo.reservas]);

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(new Date()), 30_000);
    return () => window.clearInterval(intervalo);
  }, []);

  function carregarAgenda(
    novaData: string,
    novosEstados: EstadoReserva[] = estados,
    novoMembroEquipeId = membroEquipeId,
  ) {
    setErroCarregamento(null);
    setCarregandoAgenda(true);
    iniciarTransicao(async () => {
      try {
        const inicio = dataLocalParaUtc(novaData, 0, fusoHorario);
        const fim = dataLocalParaUtc(
          adicionarDiasDataLocal(novaData, 7),
          0,
          fusoHorario,
        );
        const resultado = await listarMinhaAgendaAction({
          inicio: inicio.toISOString(),
          fim: fim.toISOString(),
          estados: novosEstados,
          membroEquipeId: novoMembroEquipeId || null,
        });
        if (resultado.sucesso) {
          setDataBase(novaData);
          setEstados(novosEstados);
          setMembroEquipeId(novoMembroEquipeId);
          setResumo(resultado.dados);
        } else {
          setErroCarregamento(resultado.erro.mensagem);
        }
      } catch {
        setErroCarregamento(
          "Não foi possível carregar seus agendamentos. Por favor, tente novamente em instantes.",
        );
      } finally {
        setCarregandoAgenda(false);
      }
    });
  }

  function navegarSemana(deltaDias: number) {
    carregarAgenda(adicionarDiasDataLocal(dataBase, deltaDias));
  }

  function alternarEstado(estado: EstadoReserva) {
    const novosEstados = estados.includes(estado)
      ? estados.filter((item) => item !== estado)
      : [...estados, estado];
    carregarAgenda(dataBase, novosEstados);
  }

  function recarregarAgenda() {
    carregarAgenda(dataBase);
  }

  function selecionarAba(valor: string) {
    const aba = normalizarAbaAgenda(valor);
    setAbaAtiva(aba);
    const url = new URL(window.location.href);
    if (aba === "reservas") url.searchParams.delete("aba");
    else url.searchParams.set("aba", aba);
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }

  function abrirWhatsapp(reserva: ReservaDTO) {
    const novaJanela = window.open("about:blank", "_blank");
    if (novaJanela) novaJanela.opener = null;

    iniciarTransicao(async () => {
      const resultado = await obterAtalhoWhatsappAction({
        origem: "PROFISSIONAL",
        tokenReserva: null,
        reservaId: reserva.id,
        destinatario: "CLIENTE",
      });

      if (resultado.sucesso) {
        try {
          if (novaJanela && !novaJanela.closed) {
            novaJanela.location.href = resultado.dados.url;
          } else {
            window.location.assign(resultado.dados.url);
          }
        } catch {
          window.location.assign(resultado.dados.url);
        }
      } else {
        novaJanela?.close();
        toast.error(resultado.erro.mensagem);
      }
    });
  }

  function executarAcao(
    motivo: string,
    pagamentoPresencialConfirmado: boolean,
  ) {
    if (!acaoSelecionada) return;
    const { reserva, tipo } = acaoSelecionada;

    iniciarTransicao(async () => {
      let resultado;

      if (tipo === "CONFIRMAR") {
        resultado = await decidirReservaAction({
          reservaId: reserva.id,
          decisao: "CONFIRMAR",
          motivo: null,
        });
      } else if (tipo === "RECUSAR") {
        resultado = await decidirReservaAction({
          reservaId: reserva.id,
          decisao: "RECUSAR",
          motivo: motivo || null,
        });
      } else if (tipo === "APROVAR_ALTERACAO") {
        resultado = await decidirSolicitacaoAlteracaoAction({
          reservaId: reserva.id,
          decisao: "APROVAR",
          motivo: null,
        });
      } else if (tipo === "RECUSAR_ALTERACAO") {
        resultado = await decidirSolicitacaoAlteracaoAction({
          reservaId: reserva.id,
          decisao: "RECUSAR",
          motivo: motivo || null,
        });
      } else if (tipo === "CONCLUIDA" || tipo === "NAO_COMPARECEU") {
        resultado = await registrarResultadoAtendimentoAction({
          reservaId: reserva.id,
          resultado: tipo,
          pagamentoPresencialConfirmado,
        });
      }

      if (resultado && resultado.sucesso) {
        toast.success("Agendamento atualizado com sucesso!");
        setAcaoSelecionada(null);
        recarregarAgenda();
      } else if (resultado) {
        toast.error(resultado.erro.mensagem);
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* SEÇÃO EM DESTAQUE: SOLICITAÇÕES PENDENTES DE CONFIRMAÇÃO */}
      {resumo.reservas.some(
        (r) => r.permissoes.podeConfirmar || r.permissoes.podeDecidirAlteracao,
      ) ? (
        <section className="rounded-lg border border-attention/30 bg-attention-muted p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock3Icon
                className="size-5 shrink-0 text-attention"
                aria-hidden="true"
              />
              <h2 className="font-display font-semibold text-lg text-foreground">
                Reservas aguardando sua confirmação (
                {
                  resumo.reservas.filter(
                    (r) =>
                      r.permissoes.podeConfirmar ||
                      r.permissoes.podeDecidirAlteracao,
                  ).length
                }
                )
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Reservas e alterações da semana selecionada. Confira o pagamento
              quando houver cobrança.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {resumo.reservas
              .filter(
                (r) =>
                  r.permissoes.podeConfirmar ||
                  r.permissoes.podeDecidirAlteracao,
              )
              .map((reserva) => (
                <CartaoReserva
                  key={reserva.id}
                  reserva={reserva}
                  fusoHorario={fusoHorario}
                  agora={agora}
                  compacto={false}
                  aoAgir={setAcaoSelecionada}
                  aoWhatsapp={abrirWhatsapp}
                  somenteLeitura={somenteLeitura}
                />
              ))}
          </div>
        </section>
      ) : null}

      <Tabs value={abaAtiva} onValueChange={selecionarAba} className="w-full">
        <TabsList className="grid min-h-11 w-full grid-cols-3">
          <TabsTrigger value="reservas">
            <span className="sm:hidden">Reservas</span>
            <span className="hidden sm:inline">Reservas da semana</span>
          </TabsTrigger>
          <TabsTrigger value="horarios">
            <span className="sm:hidden">Horários</span>
            <span className="hidden sm:inline">Grade de horários</span>
          </TabsTrigger>
          <TabsTrigger value="bloqueios">Bloqueios</TabsTrigger>
        </TabsList>

        <TabsContent value="reservas" className="space-y-4 pt-4">
          {membrosEquipe.length ? <div className="grid max-w-sm gap-2"><label htmlFor="filtro-profissional-agenda" className="text-sm font-medium">Mostrar atendimentos de</label><select id="filtro-profissional-agenda" value={membroEquipeId} disabled={carregandoAgenda} onChange={(evento) => carregarAgenda(dataBase, estados, evento.target.value)} className="h-11 w-full min-w-0 rounded-md border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"><option value="">Toda a equipe</option>{membrosEquipe.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}</select></div> : null}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => navegarSemana(-7)}
                aria-label="Semana anterior"
                disabled={carregandoAgenda}
              >
                <ChevronLeftIcon aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  carregarAgenda(
                    obterIntervaloSemanaNoFuso(fusoHorario, new Date())
                      .inicioLocal,
                  )
                }
                disabled={carregandoAgenda}
              >
                Semana atual
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => navegarSemana(7)}
                aria-label="Próxima semana"
                disabled={carregandoAgenda}
              >
                <ChevronRightIcon aria-hidden="true" />
              </Button>
            </div>
            <p className="text-sm font-medium">
              {formatadorDataCurta.format(
                new Date(`${dataBase}T00:00:00.000Z`),
              )}{" "}
              a{" "}
              {formatadorDataCurta.format(
                new Date(
                  `${adicionarDiasDataLocal(dataBase, 6)}T00:00:00.000Z`,
                ),
              )}
            </p>
          </div>

          <details>
            <summary className="cursor-pointer text-sm font-semibold">
              Filtrar por estado {estados.length ? `(${estados.length})` : ""}
            </summary>
            <div className="mt-3 flex flex-wrap gap-2">
              {todosEstados.map((estado) => (
                <label
                  key={estado}
                  className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={estados.includes(estado)}
                    disabled={carregandoAgenda}
                    onChange={() => alternarEstado(estado)}
                  />
                  {configuracaoEstadoReserva[estado].rotulo}
                </label>
              ))}
            </div>
          </details>

          {erroCarregamento ? (
            <p role="alert" className="text-sm text-destructive">
              {erroCarregamento}
            </p>
          ) : null}

          {carregandoAgenda ? (
            <div
              className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 3xl:grid-cols-7"
              aria-label="Carregando reservas"
            >
              {Array.from({ length: 7 }, (_, indice) => (
                <Card key={indice} className="gap-3 p-3">
                  <Skeleton className="mx-auto h-4 w-12" />
                  <Skeleton className="mx-auto h-6 w-8" />
                  <Skeleton className="mt-3 h-20 w-full" />
                </Card>
              ))}
            </div>
          ) : resumo.reservas.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                {estados.length
                  ? "Nenhuma reserva corresponde aos filtros desta semana."
                  : "Nenhum atendimento agendado para esta semana."}
                {estados.length ? (
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => carregarAgenda(dataBase, [])}
                  >
                    Limpar filtros
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 3xl:grid-cols-7">
              {diasSemana.map((diaFormatado) => {
                const dataDoDia = new Date(`${diaFormatado}T00:00:00.000Z`);
                const reservasDoDia = reservasPorDia.get(diaFormatado) ?? [];

                return (
                  <Card
                    key={diaFormatado}
                    className={`min-w-0 gap-0 overflow-hidden py-0 ${diaFormatado === dataLocalDaData(agora, fusoHorario) ? "border-primary" : ""}`}
                  >
                    <CardHeader className="flex flex-row items-center justify-between gap-2 border-b bg-muted/40 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {diaFormatado === dataLocalDaData(agora, fusoHorario)
                          ? "Hoje"
                          : formatadorDiaSemana.format(dataDoDia)}
                      </p>
                      <p className="font-display text-xl font-semibold tabular-nums">
                        {dataDoDia.getUTCDate()}
                      </p>
                    </CardHeader>
                    <CardContent className="space-y-3 p-3">
                      {reservasDoDia.length === 0 ? (
                        <p className="py-3 text-sm text-muted-foreground">
                          Sem reservas neste dia
                        </p>
                      ) : (
                        reservasDoDia.map((reserva) => (
                          <CartaoReserva
                            key={reserva.id}
                            reserva={reserva}
                            fusoHorario={fusoHorario}
                            agora={agora}
                            compacto
                            aoAgir={(acao) => setAcaoSelecionada(acao)}
                            aoWhatsapp={abrirWhatsapp}
                            somenteLeitura={somenteLeitura}
                          />
                        ))
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="horarios" className="pt-4">
          <EditorGrade
            gradeInicial={gradeInicial}
            somenteLeitura={somenteLeitura}
          />
        </TabsContent>

        <TabsContent value="bloqueios" className="pt-4">
          <EditorBloqueios
            bloqueiosIniciais={bloqueiosIniciais}
            somenteLeitura={somenteLeitura}
            fusoHorario={fusoHorario}
          />
        </TabsContent>
      </Tabs>

      <section
        className="grid divide-y rounded-lg border bg-card md:grid-cols-3 md:divide-x md:divide-y-0"
        aria-label="Resumo financeiro da semana"
      >
        {[
          {
            titulo: "Recebido",
            descricao: "Sinais Pix e atendimentos já pagos",
            valor: resumo.valores.recebidosCentavos,
            Icone: CircleDollarSignIcon,
            cor: "text-muted-foreground",
          },
          {
            titulo: "Pagamento pendente",
            descricao: "Aguardando confirmação do Pix",
            valor: resumo.valores.pendentesCentavos,
            Icone: Clock3Icon,
            cor: "text-muted-foreground",
          },
          {
            titulo: "Previsto",
            descricao: "A receber nos atendimentos confirmados",
            valor: resumo.valores.previstosCentavos,
            Icone: CalendarDaysIcon,
            cor: "text-muted-foreground",
          },
        ].map(({ titulo, descricao, valor, Icone, cor }) => (
          <div key={titulo} className="grid gap-2 py-5">
            <CardHeader className="flex items-start justify-between pb-1">
              <div>
                <p className="font-semibold text-sm text-foreground">
                  {titulo}
                </p>
                <CardDescription className="text-xs">
                  {descricao}
                </CardDescription>
              </div>
              <Icone className={`size-5 shrink-0 ${cor}`} aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="font-display text-2xl font-bold">
                {formatarDinheiro(valor)}
              </p>
            </CardContent>
          </div>
        ))}
      </section>

      <DialogAcaoReserva
        acao={acaoSelecionada ? { ...acaoSelecionada, fusoHorario } : null}
        pendente={carregando}
        fechar={() => setAcaoSelecionada(null)}
        concluir={executarAcao}
      />
    </div>
  );
}
