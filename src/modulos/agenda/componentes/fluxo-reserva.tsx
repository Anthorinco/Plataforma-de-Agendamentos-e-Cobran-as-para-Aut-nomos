"use client";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarDaysIcon,
  CheckIcon,
  Clock3Icon,
  InfoIcon,
  LoaderCircleIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useTransition,
} from "react";

import type { ErroActionDTO } from "@/compartilhado/contratos-action";
import { converterErrosPorCampo } from "@/compartilhado/erros-formulario";
import {
  formatarDinheiro,
  formatarDuracao,
  formatarHora,
} from "@/compartilhado/formatacao";
import { criarControleUltimaResposta } from "@/compartilhado/ultima-resposta";
import {
  formatarTelefoneVisual,
  normalizarTelefoneParaE164,
} from "@/compartilhado/telefone";
import { combinarClasses } from "@/compartilhado/utils";
import { ErroConteudo, EstadoVazio } from "@/componentes/estado-conteudo";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { Button } from "@/componentes/ui/button";
import { Input } from "@/componentes/ui/input";
import { Label } from "@/componentes/ui/label";
import { Skeleton } from "@/componentes/ui/skeleton";
import { Textarea } from "@/componentes/ui/textarea";
import {
  calcularHorariosDisponiveisAction,
  criarReservaAction,
} from "@/modulos/agenda/acoes";
import { obterHojeNoFuso } from "@/modulos/agenda/calendario";
import {
  criarEstadoInicialReserva,
  reduzirFluxoReserva,
} from "@/modulos/agenda/fluxo-reserva";
import type { ServicoDTO } from "@/modulos/servicos/contratos";
import type { EquipePublicaDTO } from "@/modulos/equipe/contratos";
import { membroAtendeServicos } from "@/modulos/equipe/regras";
import { SeletorProfissional } from "@/modulos/equipe/componentes/seletor-profissional";

type EtapaReserva = "SERVICOS" | "HORARIO" | "DADOS";

type FluxoReservaProps = Readonly<{
  perfilSlug: string;
  fusoHorario: string;
  cidade?: string | null;
  estado?: string | null;
  servicos: readonly ServicoDTO[];
  equipe?: EquipePublicaDTO;
  turnstileSiteKey?: string | null;
}>;

const ROTULOS_TIPO_LOCAL: Readonly<Record<string, string>> = {
  ENDERECO_FIXO: "no endereço do profissional",
  DOMICILIO_CLIENTE: "a domicílio",
  LOCAL_COMBINADO: "em local a combinar",
};

export function descreverFusoHorarioHumano(
  fusoHorario: string,
  cidade?: string | null,
  estado?: string | null,
): string {
  const local = cidade && estado ? `${cidade}/${estado}` : cidade || null;

  let nomeFuso = "Horário de Brasília";
  if (
    fusoHorario.includes("Sao_Paulo") ||
    fusoHorario.includes("Fortaleza") ||
    fusoHorario.includes("Belem") ||
    fusoHorario.includes("Recife") ||
    fusoHorario.includes("Maceio") ||
    fusoHorario.includes("Bahia")
  ) {
    nomeFuso = "Horário de Brasília";
  } else if (fusoHorario.includes("Manaus")) {
    nomeFuso = "Horário do Amazonas (GMT-4)";
  } else if (fusoHorario.includes("Cuiaba")) {
    nomeFuso = "Horário do Mato Grosso (GMT-4)";
  } else if (fusoHorario.includes("Campo_Grande")) {
    nomeFuso = "Horário do Mato Grosso do Sul (GMT-4)";
  } else if (fusoHorario.includes("Porto_Velho")) {
    nomeFuso = "Horário de Rondônia (GMT-4)";
  } else if (fusoHorario.includes("Rio_Branco")) {
    nomeFuso = "Horário do Acre (GMT-5)";
  } else if (fusoHorario.includes("Noronha")) {
    nomeFuso = "Horário de Fernando de Noronha (GMT-2)";
  } else {
    nomeFuso = fusoHorario.replace(/_/g, " ");
  }

  if (local) {
    return `${nomeFuso} (fuso local de ${local})`;
  }
  return `${nomeFuso} (horário local do profissional)`;
}

const nomesEtapas: Readonly<Record<EtapaReserva, string>> = {
  SERVICOS: "1. Serviços",
  HORARIO: "2. Horário",
  DADOS: "3. Dados",
};

export function FluxoReserva({
  perfilSlug,
  fusoHorario,
  cidade,
  estado,
  servicos,
  equipe,
  turnstileSiteKey,
}: FluxoReservaProps) {
  const router = useRouter();
  const descricaoFuso = descreverFusoHorarioHumano(fusoHorario, cidade, estado);
  const [estadoFluxo, despachar] = useReducer(
    reduzirFluxoReserva,
    undefined,
    criarEstadoInicialReserva,
  );
  const [controleUltimaResposta] = useState(criarControleUltimaResposta);
  const [telefone, setTelefone] = useState("");
  const [erroReserva, setErroReserva] = useState<ErroActionDTO | null>(null);
  const [buscandoHorarios, iniciarBusca] = useTransition();
  const [criandoReserva, iniciarReserva] = useTransition();
  const errosPorCampo = converterErrosPorCampo(erroReserva);

  const etapa = estadoFluxo.etapa;
  const servicoIds = estadoFluxo.servicoIds;
  const membroEquipeId = estadoFluxo.membroEquipeId ?? null;
  const membrosCompativeis = equipe?.membros.filter((membro) => membroAtendeServicos(membro, servicoIds)) ?? [];
  const nomeProfissional = membrosCompativeis.find(({ id }) => id === membroEquipeId)?.nome ?? "Sem preferência";
  const dataLocal =
    estadoFluxo.etapa === "SERVICOS" ? "" : estadoFluxo.dataLocal;
  const resultadoHorarios =
    estadoFluxo.etapa === "SERVICOS" ? null : estadoFluxo.resultadoHorarios;
  const horario = estadoFluxo.etapa === "SERVICOS" ? null : estadoFluxo.horario;
  const hojeMinimo = obterHojeNoFuso(fusoHorario, new Date());
  const selecionados = servicos.filter((servico) =>
    servicoIds.includes(servico.id),
  );
  const tipoLocalSelecionado = selecionados[0]?.tipoLocal;
  const ultimaDataConsultadaRef = useRef<string | null>(null);

  function alternarServico(servico: ServicoDTO) {
    despachar({ tipo: "ALTERNAR_SERVICO", servicoId: servico.id });
  }

  const buscarHorariosParaData = useCallback(
    (data: string) => {
      if (!data) return;
      ultimaDataConsultadaRef.current = `${membroEquipeId ?? ""}:${servicoIds.join(",")}:${data}`;
      despachar({ tipo: "BUSCAR_HORARIOS", dataLocal: data });
      const aplicarSeAtual = controleUltimaResposta.iniciar();
      iniciarBusca(async () => {
        let resultado;
        try {
          resultado = await calcularHorariosDisponiveisAction({
            perfilSlug,
            servicoIds,
            dataLocal: data,
            membroEquipeId,
          });
        } catch {
          resultado = {
            sucesso: false as const,
            erro: {
              codigo: "ERRO_INTERNO" as const,
              mensagem:
                "Não foi possível carregar os horários disponíveis. Por favor, tente novamente em instantes.",
              campos: [],
            },
          };
        }
        aplicarSeAtual(() =>
          despachar({
            tipo: "RECEBER_HORARIOS",
            dataLocal: data,
            membroEquipeId,
            resultado,
          }),
        );
      });
    },
    [controleUltimaResposta, perfilSlug, servicoIds, membroEquipeId],
  );

  // Consulta automática ao entrar na etapa de horários (trocando ou não a data)
  useEffect(() => {
    if (etapa === "HORARIO") {
      const dataAlvo = dataLocal || hojeMinimo;
      const chaveConsulta = `${membroEquipeId ?? ""}:${servicoIds.join(",")}:${dataAlvo}`;
      if (!resultadoHorarios && ultimaDataConsultadaRef.current !== chaveConsulta) {
        ultimaDataConsultadaRef.current = chaveConsulta;
        buscarHorariosParaData(dataAlvo);
      }
    } else {
      ultimaDataConsultadaRef.current = null;
    }
  }, [etapa, resultadoHorarios, dataLocal, hojeMinimo, buscarHorariosParaData, membroEquipeId, servicoIds]);

  function criarReserva(formData: FormData) {
    if (estadoFluxo.etapa !== "DADOS") return;
    const horarioSelecionado = estadoFluxo.horario;
    setErroReserva(null);
    iniciarReserva(async () => {
      const observacoes = String(formData.get("observacoes") ?? "").trim();
      const tokenTurnstile =
        String(formData.get("cf-turnstile-response") ?? "").trim() || null;
      let resultado;
      try {
        resultado = await criarReservaAction({
          perfilSlug,
          servicoIds,
          membroEquipeId,
          inicio: horarioSelecionado.inicio,
          cliente: {
            nome: String(formData.get("nome") ?? "").trim(),
            email: String(formData.get("email") ?? "").trim(),
            telefoneWhatsapp: normalizarTelefoneParaE164(telefone),
          },
          observacoes: observacoes || null,
          tokenTurnstile,
        });
      } catch {
        setErroReserva({
          codigo: "ERRO_INTERNO",
          mensagem:
            "Não foi possível concluir a solicitação do seu agendamento. Por favor, tente novamente.",
          campos: [],
        });
        return;
      }

      if (resultado.sucesso) {
        router.push(`/reserva/${resultado.dados.tokenPublico}`);
      } else {
        setErroReserva(resultado.erro);
        const primeiroCampo = resultado.erro.campos[0]?.campo;
        const id = primeiroCampo === "cliente" ? "nome" : primeiroCampo;
        if (id) {
          window.requestAnimationFrame(() =>
            document.getElementById(id)?.focus(),
          );
        }
      }
    });
  }

  if (!servicos.length) {
    return (
      <EstadoVazio
        titulo="Sem serviços disponíveis no momento"
        descricao="Este profissional ainda não disponibilizou opções para agendamento online."
      />
    );
  }

  return (
    <section
      aria-labelledby="titulo-reserva"
      className="rounded-lg border bg-card"
    >
      <header className="border-b px-4 py-5 sm:px-6">
        <h2 id="titulo-reserva" className="font-display text-xl font-semibold">
          Agendamento online
        </h2>
        <ol
          className="mt-4 grid grid-cols-3 gap-2"
          aria-label="Progresso da reserva"
        >
          {(Object.keys(nomesEtapas) as EtapaReserva[]).map((item) => {
            const ativa = etapa === item;
            const concluidas =
              (etapa === "HORARIO" && item === "SERVICOS") ||
              (etapa === "DADOS" && item !== "DADOS");
            return (
              <li
                key={item}
                className={combinarClasses(
                  "border-t-2 pt-2 text-xs font-medium sm:text-sm transition-colors",
                  ativa
                    ? "border-primary text-primary font-bold"
                    : concluidas
                      ? "border-primary/60 text-foreground"
                      : "border-border text-muted-foreground",
                )}
                aria-current={ativa ? "step" : undefined}
              >
                {nomesEtapas[item]}
              </li>
            );
          })}
        </ol>
      </header>

      <div className="p-4 sm:p-6">
        {/* ETAPA 1: SERVIÇOS */}
        {etapa === "SERVICOS" ? (
          <div>
            <div>
              <h3 className="font-display text-lg font-semibold">
                Escolha um ou mais serviços
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Confira o que está incluído, o tempo previsto e o valor antes de
                escolher um horário.
              </p>
            </div>
            <div className="mt-5 grid gap-2">
              {servicos.map((servico) => {
                const selecionado = servicoIds.includes(servico.id);
                const incompativel = Boolean(
                  tipoLocalSelecionado &&
                  servico.tipoLocal !== tipoLocalSelecionado &&
                  !selecionado,
                );
                const rotuloLocalAtual = tipoLocalSelecionado
                  ? (ROTULOS_TIPO_LOCAL[tipoLocalSelecionado] ??
                    "no formato já selecionado")
                  : "";
                return (
                  <label
                    key={servico.id}
                    className={combinarClasses(
                      "flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-[color,background-color,border-color,box-shadow,opacity]",
                      selecionado
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-border hover:border-primary/40 hover:bg-muted/30",
                      incompativel &&
                        "cursor-not-allowed opacity-60 bg-muted/30",
                    )}
                  >
                    <input
                      type="checkbox"
                      name="servicoIds"
                      value={servico.id}
                      checked={selecionado}
                      disabled={incompativel}
                      aria-describedby={
                        incompativel
                          ? `incompativel-${servico.id}`
                          : undefined
                      }
                      onChange={() => alternarServico(servico)}
                      className="mt-1 size-4 rounded accent-primary"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {servico.nome}
                        </span>
                        <span className="font-display font-semibold text-foreground">
                          {formatarDinheiro(servico.precoCentavos)}
                        </span>
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock3Icon className="size-3.5" aria-hidden="true" />
                          {formatarDuracao(servico.duracaoMinutos)}
                        </span>
                        {servico.regraCobranca === "SINAL" &&
                        servico.valorSinalCentavos ? (
                          <span className="rounded bg-primary/10 px-1.5 py-0.5 font-medium text-primary">
                            Sinal Pix de{" "}
                            {formatarDinheiro(servico.valorSinalCentavos)}
                          </span>
                        ) : servico.regraCobranca === "INTEGRAL_ANTECIPADO" ? (
                          <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-foreground">
                            100% antecipado (Pix)
                          </span>
                        ) : (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">
                            Pagamento presencial
                          </span>
                        )}
                      </span>
                      {servico.descricao ? (
                        <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                          {servico.descricao}
                        </span>
                      ) : null}
                      {incompativel ? (
                        <span
                          id={`incompativel-${servico.id}`}
                          className="mt-2.5 flex items-start gap-1.5 rounded-md border border-border/70 bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground"
                        >
                          <InfoIcon
                            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span>
                            Incompatível com esta reserva: este serviço é atendido em local diferente do atendimento {rotuloLocalAtual}. Para escolhê-lo, desmarque os anteriores ou faça uma reserva separada.
                          </span>
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm text-muted-foreground">
                {servicoIds.length === 0
                  ? "Selecione ao menos um serviço para prosseguir."
                  : `${servicoIds.length} serviço(s) selecionado(s)`}
              </span>
              <Button
                type="button"
                disabled={!servicoIds.length}
                onClick={() => despachar({ tipo: "AVANCAR_HORARIO" })}
              >
                Ver datas e horários
                <ArrowRightIcon aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}

        {/* ETAPA 2: DATA E HORÁRIO */}
        {etapa === "HORARIO" ? (
          <div>
            {equipe?.habilitada ? (
              <SeletorProfissional membros={membrosCompativeis} selecionadoId={membroEquipeId} aoSelecionar={(id) => despachar({ tipo: "SELECIONAR_PROFISSIONAL", membroEquipeId: id })} />
            ) : null}
            <h3 className="font-display text-lg font-semibold">
              Escolha o melhor dia e horário
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Selecione uma data no calendário abaixo para consultar os horários
              livres em tempo real ({descricaoFuso}).
            </p>

            <form
              onSubmit={(evento) => {
                evento.preventDefault();
                const formData = new FormData(evento.currentTarget);
                const data = String(formData.get("dataLocal") ?? "");
                if (data) {
                  buscarHorariosParaData(data);
                }
              }}
              className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="grid flex-1 gap-2">
                <Label htmlFor="dataLocal">Dia do atendimento</Label>
                <Input
                  id="dataLocal"
                  name="dataLocal"
                  type="date"
                  min={hojeMinimo}
                  required
                  value={dataLocal || hojeMinimo}
                  onChange={(evento) => {
                    const novaData = evento.target.value;
                    if (
                      /^\d{4}-\d{2}-\d{2}$/.test(novaData) &&
                      novaData !== dataLocal
                    ) {
                      buscarHorariosParaData(novaData);
                    }
                  }}
                  className="h-10"
                />
              </div>
              <Button
                type="submit"
                variant="default"
                disabled={buscandoHorarios}
                className="h-10"
              >
                {buscandoHorarios ? (
                  <LoaderCircleIcon
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <CalendarDaysIcon aria-hidden="true" />
                )}
                {buscandoHorarios ? "Consultando…" : "Ver horários livres"}
              </Button>
            </form>

            <div
              className="mt-6"
              aria-live="polite"
              aria-busy={buscandoHorarios}
            >
              {buscandoHorarios ? (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {Array.from({ length: 8 }, (_, indice) => (
                    <Skeleton key={indice} className="h-11 rounded-lg" />
                  ))}
                </div>
              ) : resultadoHorarios?.sucesso ? (
                resultadoHorarios.dados.length ? (
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <p className="font-semibold uppercase text-muted-foreground">
                        Horários disponíveis nesta data (
                        {resultadoHorarios.dados.length}):
                      </p>
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Clock3Icon className="size-3.5 text-primary" aria-hidden="true" />
                        <span>{descricaoFuso}</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {resultadoHorarios.dados.map((item) => (
                        <Button
                          key={item.inicio}
                          type="button"
                          variant={
                            horario?.inicio === item.inicio
                              ? "default"
                              : "outline"
                          }
                          aria-pressed={horario?.inicio === item.inicio}
                          onClick={() =>
                            despachar({
                              tipo: "SELECIONAR_HORARIO",
                              horario: item,
                            })
                          }
                          className={combinarClasses(
                            "h-11 text-base font-semibold",
                            horario?.inicio === item.inicio
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "hover:border-primary hover:text-primary",
                          )}
                        >
                          {formatarHora(item.inicio, fusoHorario)}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed p-6 text-center">
                    <p className="font-semibold text-foreground">
                      Nenhum horário livre nesta data
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Não há vagas disponíveis para essa escolha neste dia. Escolha outra data{equipe?.habilitada ? " ou outro profissional" : ""} acima.
                    </p>
                  </div>
                )
              ) : resultadoHorarios ? (
                <ErroConteudo erro={resultadoHorarios.erro} />
              ) : (
                <div className="rounded-lg border bg-muted/20 p-4 text-sm text-muted-foreground flex items-center gap-2">
                  <InfoIcon
                    className="size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Clique no botão &quot;Ver horários livres&quot; para exibir os
                  horários da data escolhida.
                </div>
              )}
            </div>

            <div className="mt-8 flex items-center justify-between border-t pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={() => despachar({ tipo: "VOLTAR_SERVICOS" })}
              >
                <ArrowLeftIcon aria-hidden="true" />
                Voltar aos serviços
              </Button>
              <Button
                type="button"
                disabled={!horario}
                onClick={() => despachar({ tipo: "AVANCAR_DADOS" })}
              >
                Preencher meus dados
                <ArrowRightIcon aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}

        {/* ETAPA 3: DADOS DO CLIENTE */}
        {etapa === "DADOS" && horario ? (
          <form
            onSubmit={(evento) => {
              evento.preventDefault();
              criarReserva(new FormData(evento.currentTarget));
            }}
          >
            <h3 className="font-display text-lg font-semibold">
              Revise o horário e preencha seus dados
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Revise o resumo do agendamento e preencha suas informações para
              receber a confirmação.
            </p>

            {/* RESUMO DETALHADO E TRANSPARENTE */}
            <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
              <dl className="grid gap-2.5">
                {equipe?.habilitada ? <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Profissional</dt><dd className="min-w-0 break-words text-right font-medium">{nomeProfissional}</dd></div> : null}
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Serviço(s)</dt>
                  <dd className="text-right font-medium text-foreground">
                    {selecionados.map((item) => item.nome).join(" + ")}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Tempo previsto</dt>
                  <dd className="font-medium">
                    {formatarDuracao(horario.duracaoAtendimentoMinutos)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Data e Horário</dt>
                  <dd className="text-right">
                    <span className="block font-bold text-primary">
                      {new Intl.DateTimeFormat("pt-BR", {
                        dateStyle: "full",
                        timeStyle: "short",
                        hour12: false,
                        hourCycle: "h23",
                        timeZone: fusoHorario,
                      }).format(new Date(horario.inicio))}
                    </span>
                    <span className="block text-xs text-muted-foreground mt-0.5">
                      {descricaoFuso}
                    </span>
                  </dd>
                </div>

                <div className="border-t pt-2.5 flex justify-between gap-4">
                  <dt className="text-muted-foreground font-medium">
                    Valor Total do Atendimento
                  </dt>
                  <dd className="font-display text-lg font-bold text-foreground">
                    {formatarDinheiro(horario.precoTotalCentavos)}
                  </dd>
                </div>

                {horario.valorAntecipadoCentavos > 0 ? (
                  <div className="rounded-md border border-primary/20 bg-primary/10 p-3 mt-1 grid gap-2">
                    <div className="flex justify-between gap-4 font-semibold text-primary">
                      <dt>
                        {horario.valorAntecipadoCentavos >=
                        horario.precoTotalCentavos
                          ? "Pagamento integral via Pix:"
                          : "Sinal antecipado via Pix:"}
                      </dt>
                      <dd>
                        {formatarDinheiro(horario.valorAntecipadoCentavos)}
                      </dd>
                    </div>
                    {horario.valorAntecipadoCentavos <
                    horario.precoTotalCentavos ? (
                      <div className="flex justify-between gap-4 text-xs text-muted-foreground">
                        <dt>Restante a pagar no dia do atendimento:</dt>
                        <dd>
                          {formatarDinheiro(
                            horario.precoTotalCentavos -
                              horario.valorAntecipadoCentavos,
                          )}
                        </dd>
                      </div>
                    ) : null}
                    <p className="text-xs text-muted-foreground border-t border-primary/15 pt-1.5 leading-relaxed">
                      O Pix vai direto para a conta do profissional. O AgendaJá
                      não consulta o banco nem confirma a vaga automaticamente;
                      o profissional verifica o recebimento e decide se aprova
                      o pedido.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs font-medium text-muted-foreground">
                    ✓ Pagamento presencial: valor total pago diretamente no dia
                    do atendimento.
                  </p>
                )}
              </dl>
            </div>

            {/* FORMULÁRIO */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="nome">Seu nome completo</Label>
                <Input
                  id="nome"
                  name="nome"
                  placeholder="Ex.: Carlos Silva…"
                  autoComplete="name"
                  minLength={2}
                  maxLength={120}
                  required
                  aria-invalid={Boolean(errosPorCampo.cliente)}
                  aria-describedby={
                    errosPorCampo.cliente ? "erro-cliente" : undefined
                  }
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="telefoneWhatsapp">Seu WhatsApp (com DDD)</Label>
                <Input
                  id="telefoneWhatsapp"
                  name="telefoneWhatsapp"
                  type="tel"
                  placeholder="(79) 99999-9999"
                  value={telefone}
                  onChange={(e) =>
                    setTelefone(formatarTelefoneVisual(e.target.value))
                  }
                  autoComplete="tel"
                  required
                  aria-invalid={Boolean(errosPorCampo.cliente)}
                  aria-describedby={`ajuda-whatsapp${errosPorCampo.cliente ? " erro-cliente" : ""}`}
                />
                <p
                  id="ajuda-whatsapp"
                  className="text-xs text-muted-foreground"
                >
                  O profissional poderá entrar em contato por este número.
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="email">Seu e-mail</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="exemplo@gmail.com"
                  autoComplete="email"
                  spellCheck={false}
                  maxLength={254}
                  required
                  aria-invalid={Boolean(errosPorCampo.cliente)}
                  aria-describedby={
                    errosPorCampo.cliente ? "erro-cliente" : undefined
                  }
                />
              </div>

              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="observacoes">
                  Algum recado ou observação? (opcional)
                </Label>
                <Textarea
                  id="observacoes"
                  name="observacoes"
                  placeholder="Ex.: É a primeira vez que vou ao local…"
                  maxLength={1000}
                  rows={3}
                  aria-invalid={Boolean(errosPorCampo.observacoes)}
                  aria-describedby={
                    errosPorCampo.observacoes ? "erro-observacoes" : undefined
                  }
                />
                {errosPorCampo.observacoes?.[0] ? (
                  <p id="erro-observacoes" className="text-xs text-destructive">
                    {errosPorCampo.observacoes[0]}
                  </p>
                ) : null}
              </div>
              {errosPorCampo.cliente?.[0] ? (
                <p
                  id="erro-cliente"
                  className="text-xs text-destructive sm:col-span-2"
                >
                  {errosPorCampo.cliente[0]}
                </p>
              ) : null}
            </div>

            {turnstileSiteKey ? (
              <div className="mt-4">
                <Script
                  src="https://challenges.cloudflare.com/turnstile/v0/api.js"
                  strategy="afterInteractive"
                />
                <div
                  className="cf-turnstile"
                  data-sitekey={turnstileSiteKey}
                  data-theme="auto"
                />
              </div>
            ) : null}
            {errosPorCampo.tokenTurnstile?.[0] ? (
              <p className="mt-2 text-xs text-destructive">
                {errosPorCampo.tokenTurnstile[0]}
              </p>
            ) : null}

            {erroReserva ? (
              <div className="mt-5">
                <Alert variant="destructive" aria-live="polite">
                  <AlertTitle>
                    Não foi possível concluir o agendamento
                  </AlertTitle>
                  <AlertDescription>
                    {erroReserva.mensagem}
                    <p className="mt-1 text-xs opacity-90">
                      Dica: Se o horário foi ocupado por outro cliente, volte um
                      passo e escolha outro horário disponível.
                    </p>
                  </AlertDescription>
                </Alert>
              </div>
            ) : null}

            <p className="mt-5 text-xs text-muted-foreground">
              Ao solicitar, seu pedido aguarda a decisão do profissional. A confirmação do horário depende da aprovação dele.
            </p>

            <div className="mt-4 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                onClick={() => despachar({ tipo: "VOLTAR_HORARIO" })}
                disabled={criandoReserva}
              >
                <ArrowLeftIcon aria-hidden="true" />
                Trocar horário
              </Button>
              <Button
                type="submit"
                disabled={criandoReserva}
                className="font-semibold"
              >
                {criandoReserva ? (
                  <>
                    <LoaderCircleIcon
                      className="mr-2 animate-spin"
                      aria-hidden="true"
                    />
                    Enviando solicitação…
                  </>
                ) : (
                  <>
                    Solicitar agendamento
                    <CheckIcon aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </section>
  );
}
