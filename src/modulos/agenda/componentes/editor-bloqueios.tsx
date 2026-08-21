import { CalendarOffIcon, LoaderCircleIcon, Trash2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import type { ErroActionDTO } from "@/compartilhado/contratos-action";
import { formatarDataHora } from "@/compartilhado/formatacao";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";
import { Input } from "@/componentes/ui/input";
import { Label } from "@/componentes/ui/label";
import {
  criarBloqueioAgendaAction,
  removerBloqueioAgendaAction,
} from "@/modulos/agenda/acoes";
import { dataHoraLocalParaUtc } from "@/modulos/agenda/calendario";
import type { BloqueioAgendaDTO } from "@/modulos/agenda/contratos";

function mensagemDoCampo(
  erro: ErroActionDTO | null,
  campo: string,
): string | null {
  return erro?.campos.find((item) => item.campo === campo)?.mensagens[0] ?? null;
}

type EditorBloqueiosProps = Readonly<{
  bloqueiosIniciais: readonly BloqueioAgendaDTO[];
  somenteLeitura: boolean;
  fusoHorario: string;
}>;

export function EditorBloqueios({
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
  const [pendente, iniciarTransicao] = useTransition();
  const erroInicio = mensagemDoCampo(erro, "inicio");
  const erroFim = mensagemDoCampo(erro, "fim");

  function criar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formularioElemento = evento.currentTarget;
    const formulario = new FormData(formularioElemento);
    let inicio: string;
    let fim: string;
    try {
      inicio = dataHoraLocalParaUtc(
        String(formulario.get("inicio") ?? ""),
        fusoHorario,
      ).toISOString();
      fim = dataHoraLocalParaUtc(
        String(formulario.get("fim") ?? ""),
        fusoHorario,
      ).toISOString();
    } catch {
      setErro({
        codigo: "DADOS_INVALIDOS",
        mensagem: "Informe datas e horários válidos.",
        campos: [],
      });
      return;
    }
    const motivoTexto = String(formulario.get("motivo") ?? "").trim();
    setErro(null);

    iniciarTransicao(async () => {
      const resultado = await criarBloqueioAgendaAction({
        inicio,
        fim,
        motivo: motivoTexto || null,
      });
      if (!resultado.sucesso) {
        setErro(resultado.erro);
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
      toast.success("Período bloqueado.");
    });
  }

  function remover(id: string) {
    if (!window.confirm("Remover este bloqueio da agenda?")) return;
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await removerBloqueioAgendaAction({ bloqueioId: id });
      if (!resultado.sucesso) {
        setErro(resultado.erro);
        return;
      }
      setBloqueios((atuais) =>
        atuais.filter((item) => item.id !== resultado.dados.bloqueioId),
      );
      toast.success("Bloqueio removido.");
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Novo bloqueio</CardTitle>
          <CardDescription>Feche um período específico da agenda.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={criar} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="inicio-bloqueio">Início</Label>
              <Input
                id="inicio-bloqueio"
                name="inicio"
                type="datetime-local"
                required
                disabled={somenteLeitura || pendente}
                aria-invalid={Boolean(erroInicio)}
                aria-describedby={erroInicio ? "erro-inicio-bloqueio" : undefined}
              />
              {erroInicio ? (
                <p id="erro-inicio-bloqueio" className="text-sm text-destructive">
                  {erroInicio}
                </p>
              ) : null}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="fim-bloqueio">Fim</Label>
              <Input
                id="fim-bloqueio"
                name="fim"
                type="datetime-local"
                required
                disabled={somenteLeitura || pendente}
                aria-invalid={Boolean(erroFim)}
                aria-describedby={erroFim ? "erro-fim-bloqueio" : undefined}
              />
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
                <LoaderCircleIcon className="animate-spin" />
              ) : (
                <CalendarOffIcon />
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
                className="flex items-center justify-between gap-3 border-b pb-3"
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
                  onClick={() => remover(bloqueio.id)}
                  aria-label="Remover bloqueio"
                >
                  <Trash2Icon />
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
