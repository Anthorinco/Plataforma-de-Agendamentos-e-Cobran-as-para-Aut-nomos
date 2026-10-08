import { CalendarOffIcon, LoaderCircleIcon, Trash2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import type { ErroActionDTO } from "@/compartilhado/contratos-action";
import { converterErrosPorCampo } from "@/compartilhado/erros-formulario";
import { formatarDataHora } from "@/compartilhado/formatacao";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/componentes/ui/dialog";
import { Input } from "@/componentes/ui/input";
import { Label } from "@/componentes/ui/label";
import {
  criarBloqueioAgendaAction,
  removerBloqueioAgendaAction,
} from "@/modulos/agenda/acoes";
import { dataHoraLocalParaUtc } from "@/modulos/agenda/calendario";
import type { BloqueioAgendaDTO } from "@/modulos/agenda/contratos";

type EditorBloqueiosProps = Readonly<{
  membroEquipeId?: string;
  bloqueiosIniciais: readonly BloqueioAgendaDTO[];
  somenteLeitura: boolean;
  fusoHorario: string;
}>;

export function EditorBloqueios({
  membroEquipeId,
  bloqueiosIniciais,
  somenteLeitura,
  fusoHorario,
}: EditorBloqueiosProps) {
  const [bloqueios, setBloqueios] = useState(() =>
    [...bloqueiosIniciais].sort(
      (primeiro, segundo) =>
        new Date(primeiro.inicio).getTime() - new Date(segundo.inicio).getTime(),
    ),
  );
  const [erro, setErro] = useState<ErroActionDTO | null>(null);
  const [bloqueioParaRemover, setBloqueioParaRemover] = useState<string | null>(
    null,
  );
  const [pendente, iniciarTransicao] = useTransition();
  const errosPorCampo = converterErrosPorCampo(erro);
  const erroInicio = errosPorCampo.inicio?.[0] ?? null;
  const erroFim = errosPorCampo.fim?.[0] ?? null;

  function focarPrimeiroErro(erroAction: ErroActionDTO) {
    const campo = erroAction.campos[0]?.campo;
    if (!campo) return;
    const id = campo === "fim" ? "fim-bloqueio" : "inicio-bloqueio";
    window.requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

  function criar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formularioElemento = evento.currentTarget;
    const formulario = new FormData(formularioElemento);
    let inicio: string;
    let fim: string;
    try {
      inicio = dataHoraLocalParaUtc(
        `${formulario.get("inicioData") ?? ""}T${formulario.get("inicioHora") ?? ""}`,
        fusoHorario,
      ).toISOString();
      fim = dataHoraLocalParaUtc(
        `${formulario.get("fimData") ?? ""}T${formulario.get("fimHora") ?? ""}`,
        fusoHorario,
      ).toISOString();
    } catch {
      const erroDatas: ErroActionDTO = {
        codigo: "DADOS_INVALIDOS",
        mensagem: "Por favor, informe a data e os horários de início e término.",
        campos: [
          { campo: "inicio", mensagens: ["Informe o dia e horário inicial."] },
          { campo: "fim", mensagens: ["Informe o dia e horário final."] },
        ],
      };
      setErro(erroDatas);
      focarPrimeiroErro(erroDatas);
      return;
    }
    if (new Date(inicio).getTime() >= new Date(fim).getTime()) {
      const erroPeriodo: ErroActionDTO = {
        codigo: "DADOS_INVALIDOS",
        mensagem: "O término do bloqueio deve ser posterior ao início.",
        campos: [
          {
            campo: "fim",
            mensagens: ["O horário final precisa ser posterior ao horário de início."],
          },
        ],
      };
      setErro(erroPeriodo);
      focarPrimeiroErro(erroPeriodo);
      return;
    }
    const motivoTexto = String(formulario.get("motivo") ?? "").trim();
    setErro(null);

    iniciarTransicao(async () => {
      let resultado;
      try {
        resultado = await criarBloqueioAgendaAction({
          membroEquipeId,
          inicio,
          fim,
          motivo: motivoTexto || null,
        });
      } catch {
        setErro({
          codigo: "ERRO_INTERNO",
          mensagem: "Não foi possível salvar o bloqueio na agenda. Por favor, tente novamente.",
          campos: [],
        });
        return;
      }
      if (!resultado.sucesso) {
        setErro(resultado.erro);
        focarPrimeiroErro(resultado.erro);
        return;
      }
      setBloqueios((atuais) =>
        [...atuais, resultado.dados].sort(
          (primeiro, segundo) =>
            new Date(primeiro.inicio).getTime() -
            new Date(segundo.inicio).getTime(),
        ),
      );
      formularioElemento.reset();
      toast.success("Horário bloqueado na agenda com sucesso!");
    });
  }

  function remover() {
    if (!bloqueioParaRemover) return;
    setErro(null);
    iniciarTransicao(async () => {
      let resultado;
      try {
        resultado = await removerBloqueioAgendaAction({
          bloqueioId: bloqueioParaRemover,
        });
      } catch {
        setErro({
          codigo: "ERRO_INTERNO",
          mensagem: "Não foi possível remover o bloqueio. Por favor, tente novamente.",
          campos: [],
        });
        return;
      }
      if (!resultado.sucesso) {
        setErro(resultado.erro);
        return;
      }
      setBloqueios((atuais) =>
        atuais.filter((item) => item.id !== resultado.dados.bloqueioId),
      );
      setBloqueioParaRemover(null);
      toast.success("Bloqueio removido com sucesso!");
    });
  }

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <Card>
        <CardHeader>
          <CardTitle>Novo bloqueio</CardTitle>
          <CardDescription>
            {membroEquipeId ? "Afeta somente este profissional. " : "Afeta todos os profissionais do estabelecimento. "}
            Feche um período específico da agenda. Use o formato 24 horas
            (ex.: 18:30).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={criar} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="inicio-bloqueio">Início</Label>
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                <Input
                  id="inicio-bloqueio"
                  name="inicioData"
                  type="date"
                  aria-label="Data de início"
                  required
                  disabled={somenteLeitura || pendente}
                  aria-invalid={Boolean(erroInicio)}
                  aria-describedby={erroInicio ? "erro-inicio-bloqueio" : undefined}
                />
                <Input
                  id="inicio-hora-bloqueio"
                  name="inicioHora"
                  type="text"
                  placeholder="HH:mm"
                  pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                  maxLength={5}
                  title="Informe um horário de 00:00 a 23:59."
                  autoComplete="off"
                  aria-label="Horário de início (24 horas)"
                  required
                  disabled={somenteLeitura || pendente}
                  aria-invalid={Boolean(erroInicio)}
                  aria-describedby={erroInicio ? "erro-inicio-bloqueio" : undefined}
                />
              </div>
              {erroInicio ? (
                <p id="erro-inicio-bloqueio" className="text-sm text-destructive">
                  {erroInicio}
                </p>
              ) : null}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="fim-bloqueio">Fim</Label>
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                <Input
                  id="fim-bloqueio"
                  name="fimData"
                  type="date"
                  aria-label="Data de término"
                  required
                  disabled={somenteLeitura || pendente}
                  aria-invalid={Boolean(erroFim)}
                  aria-describedby={erroFim ? "erro-fim-bloqueio" : undefined}
                />
                <Input
                  id="fim-hora-bloqueio"
                  name="fimHora"
                  type="text"
                  placeholder="HH:mm"
                  pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                  maxLength={5}
                  title="Informe um horário de 00:00 a 23:59."
                  autoComplete="off"
                  aria-label="Horário de término (24 horas)"
                  required
                  disabled={somenteLeitura || pendente}
                  aria-invalid={Boolean(erroFim)}
                  aria-describedby={erroFim ? "erro-fim-bloqueio" : undefined}
                />
              </div>
              {erroFim ? (
                <p id="erro-fim-bloqueio" className="text-sm text-destructive">
                  {erroFim}
                </p>
              ) : null}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="motivo-bloqueio">Motivo opcional</Label>
              <Input
                id="motivo-bloqueio"
                name="motivo"
                maxLength={300}
                disabled={somenteLeitura || pendente}
              />
            </div>
            {erro && !erroInicio && !erroFim ? (
              <p role="alert" className="text-sm text-destructive">
                {erro.mensagem}
              </p>
            ) : null}
            <Button type="submit" disabled={pendente || somenteLeitura}>
              {pendente ? (
                <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
              ) : (
                <CalendarOffIcon aria-hidden="true" />
              )}
              Bloquear período
            </Button>
          </form>
        </CardContent>
        </Card>
        <Card>
        <CardHeader>
          <CardTitle>Períodos bloqueados</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {bloqueios.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum bloqueio nesta semana.
            </p>
          ) : (
            bloqueios.map((bloqueio) => (
              <div
                key={bloqueio.id}
                className="flex flex-col items-start justify-between gap-3 border-b pb-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-semibold">
                    {bloqueio.motivo || "Indisponível"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {formatarDataHora(bloqueio.inicio, fusoHorario)} até{" "}
                    {formatarDataHora(bloqueio.fim, fusoHorario)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={somenteLeitura || pendente}
                  onClick={() => setBloqueioParaRemover(bloqueio.id)}
                  aria-label="Remover bloqueio"
                >
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </div>
            ))
          )}
        </CardContent>
        </Card>
      </div>

      <Dialog
        open={Boolean(bloqueioParaRemover)}
        onOpenChange={(aberto) => {
          if (!aberto && !pendente) setBloqueioParaRemover(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover bloqueio?</DialogTitle>
            <DialogDescription>
              O período voltará a participar do cálculo de horários disponíveis.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={pendente}
              onClick={() => setBloqueioParaRemover(null)}
            >
              Manter bloqueio
            </Button>
            <Button variant="destructive" disabled={pendente} onClick={remover}>
              {pendente ? (
                <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
              ) : null}
              Remover bloqueio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
