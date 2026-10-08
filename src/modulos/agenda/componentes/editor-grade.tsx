import { CheckIcon, LoaderCircleIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import type { ErroActionDTO } from "@/compartilhado/contratos-action";
import { converterErrosPorCampo } from "@/compartilhado/erros-formulario";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";
import { Input } from "@/componentes/ui/input";
import { salvarGradeSemanalAction } from "@/modulos/agenda/acoes";
import type {
  DiaDaSemana,
  GradeSemanalDTO,
  JanelaAtendimentoInput,
} from "@/modulos/agenda/contratos";

const dias = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
] as const;

type LinhaGrade = Readonly<{
  chave: string;
  diaDaSemana: DiaDaSemana;
  inicio: string;
  fim: string;
}>;

function converterHorarioParaMinutos(valor: string): number | null {
  const correspondencia = /^(\d{2}):(\d{2})$/.exec(valor);
  if (!correspondencia) return null;
  const hora = Number(correspondencia[1]);
  const minuto = Number(correspondencia[2]);
  if (hora > 23 || minuto > 59) return null;
  return hora * 60 + minuto;
}

function formatarMinutosComoHorario(valor: number): string {
  return `${String(Math.floor(valor / 60)).padStart(2, "0")}:${String(valor % 60).padStart(2, "0")}`;
}

function linhasDaGrade(grade: GradeSemanalDTO): LinhaGrade[] {
  return grade.janelas.map(({ id, diaDaSemana, inicioMinutos, fimMinutos }) => ({
    chave: id,
    diaDaSemana,
    inicio: formatarMinutosComoHorario(inicioMinutos),
    fim: formatarMinutosComoHorario(fimMinutos),
  }));
}

function validarGrade(linhas: readonly LinhaGrade[]):
  | Readonly<{ sucesso: true; janelas: readonly JanelaAtendimentoInput[] }>
  | Readonly<{ sucesso: false; erro: ErroActionDTO }> {
  const janelas: JanelaAtendimentoInput[] = [];
  const campos: { campo: string; mensagens: readonly string[] }[] = [];

  linhas.forEach((linha, indice) => {
    const inicioMinutos = converterHorarioParaMinutos(linha.inicio);
    const fimMinutos = converterHorarioParaMinutos(linha.fim);
    if (inicioMinutos === null || fimMinutos === null) {
      campos.push({
        campo: `janelas.${indice}`,
        mensagens: ["Informe o início e o término no formato 24 horas (ex.: 18:30)."],
      });
      return;
    }
    if (inicioMinutos >= fimMinutos) {
      campos.push({
        campo: `janelas.${indice}`,
        mensagens: ["O horário de término deve ser posterior ao de início."],
      });
      return;
    }
    janelas.push({
      diaDaSemana: linha.diaDaSemana,
      inicioMinutos,
      fimMinutos,
    });
  });

  return campos.length
    ? {
        sucesso: false,
        erro: {
          codigo: "DADOS_INVALIDOS",
          mensagem: "Verifique os horários informados. O término deve ser após o início e não pode haver sobreposição de horários no mesmo dia.",
          campos,
        },
      }
    : { sucesso: true, janelas };
}

type EditorGradeProps = Readonly<{
  membroEquipeId?: string;
  gradeInicial: GradeSemanalDTO;
  somenteLeitura: boolean;
}>;

export function EditorGrade({
  membroEquipeId,
  gradeInicial,
  somenteLeitura,
}: EditorGradeProps) {
  const [linhas, setLinhas] = useState<LinhaGrade[]>(() =>
    linhasDaGrade(gradeInicial),
  );
  const [erro, setErro] = useState<ErroActionDTO | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const errosPorCampo = converterErrosPorCampo(erro);

  function erroDaLinha(indice: number): string | null {
    const prefixo = `janelas.${indice}`;
    const entrada = Object.entries(errosPorCampo).find(
      ([campo]) => campo === prefixo || campo.startsWith(`${prefixo}.`),
    );
    return entrada?.[1][0] ?? null;
  }

  function atualizarLinha(
    chave: string,
    campo: "inicio" | "fim",
    valor: string,
  ) {
    setLinhas((atuais) =>
      atuais.map((linha) =>
        linha.chave === chave ? { ...linha, [campo]: valor } : linha,
      ),
    );
  }

  function focarPrimeiroErro(erroAction: ErroActionDTO) {
    const campo = erroAction.campos[0]?.campo;
    const indice = campo ? Number(/^janelas\.(\d+)/.exec(campo)?.[1]) : NaN;
    const linha = Number.isInteger(indice) ? linhas[indice] : undefined;
    if (!linha) return;
    window.requestAnimationFrame(() =>
      document.getElementById(`inicio-grade-${linha.chave}`)?.focus(),
    );
  }

  function salvar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const validacao = validarGrade(linhas);
    if (!validacao.sucesso) {
      setErro(validacao.erro);
      focarPrimeiroErro(validacao.erro);
      return;
    }

    setErro(null);
    iniciarTransicao(async () => {
      let resultado;
      try {
        resultado = await salvarGradeSemanalAction({
          membroEquipeId,
          janelas: validacao.janelas,
        });
      } catch {
        setErro({
          codigo: "ERRO_INTERNO",
          mensagem: "Não foi possível salvar os horários de atendimento. Por favor, tente novamente em instantes.",
          campos: [],
        });
        return;
      }
      if (!resultado.sucesso) {
        setErro(resultado.erro);
        focarPrimeiroErro(resultado.erro);
        return;
      }
      setLinhas(linhasDaGrade(resultado.dados));
      toast.success("Horários de atendimento salvos com sucesso!");
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Disponibilidade semanal</CardTitle>
        <CardDescription>
          {membroEquipeId ? "Esses horários são exclusivos deste profissional. " : "Esses horários valem para quem usa a grade do estabelecimento. "}
          Adicione um ou mais intervalos para cada dia de atendimento. Use o
          formato 24 horas (ex.: 09:00 até 18:30).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={salvar}>
          {dias.map((nome, dia) => {
            const linhasDoDia = linhas
              .map((linha, indice) => ({ linha, indice }))
              .filter(({ linha }) => linha.diaDaSemana === dia);

            return (
              <section
                key={nome}
                className="grid gap-3 border-b pb-4 sm:grid-cols-[8rem_1fr]"
                aria-labelledby={`dia-grade-${dia}`}
              >
                <div>
                  <h3 id={`dia-grade-${dia}`} className="font-semibold">
                    {nome}
                  </h3>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={somenteLeitura || pendente}
                    onClick={() =>
                      setLinhas((atuais) => [
                        ...atuais,
                        {
                          chave: crypto.randomUUID(),
                          diaDaSemana: dia as DiaDaSemana,
                          inicio: "09:00",
                          fim: "18:00",
                        },
                      ])
                    }
                  >
                    <PlusIcon aria-hidden="true" />
                    Horário
                  </Button>
                </div>

                <div className="grid gap-2">
                  {linhasDoDia.length === 0 ? (
                    <p className="py-2 text-sm text-muted-foreground">Fechado</p>
                  ) : (
                    linhasDoDia.map(({ linha, indice }) => {
                      const erroLinha = erroDaLinha(indice);
                      return (
                        <div
                          key={linha.chave}
                          className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-md border p-2 sm:grid-cols-[1fr_auto_1fr_auto]"
                        >
                          <Input
                            id={`inicio-grade-${linha.chave}`}
                            name={`janelas.${indice}.inicio`}
                            type="text"
                            placeholder="HH:mm"
                            pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                            maxLength={5}
                            title="Informe um horário de 00:00 a 23:59."
                            required
                            autoComplete="off"
                            aria-label={`Início de ${nome} (24 horas)`}
                            aria-invalid={Boolean(erroLinha)}
                            aria-describedby={
                              erroLinha ? `erro-grade-${linha.chave}` : undefined
                            }
                            value={linha.inicio}
                            disabled={somenteLeitura || pendente}
                            onChange={(evento) =>
                              atualizarLinha(
                                linha.chave,
                                "inicio",
                                evento.target.value,
                              )
                            }
                          />
                          <span className="text-sm text-muted-foreground">até</span>
                          <Input
                            id={`fim-grade-${linha.chave}`}
                            name={`janelas.${indice}.fim`}
                            type="text"
                            placeholder="HH:mm"
                            pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                            maxLength={5}
                            title="Informe um horário de 00:00 a 23:59."
                            required
                            autoComplete="off"
                            aria-label={`Fim de ${nome} (24 horas)`}
                            aria-invalid={Boolean(erroLinha)}
                            aria-describedby={
                              erroLinha ? `erro-grade-${linha.chave}` : undefined
                            }
                            value={linha.fim}
                            disabled={somenteLeitura || pendente}
                            onChange={(evento) =>
                              atualizarLinha(
                                linha.chave,
                                "fim",
                                evento.target.value,
                              )
                            }
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={somenteLeitura || pendente}
                            onClick={() =>
                              setLinhas((atuais) =>
                                atuais.filter(
                                  (item) => item.chave !== linha.chave,
                                ),
                              )
                            }
                            aria-label={`Remover horário de ${nome}`}
                          >
                            <Trash2Icon aria-hidden="true" />
                          </Button>
                          {erroLinha ? (
                            <p
                              id={`erro-grade-${linha.chave}`}
                              className="col-span-full text-xs text-destructive"
                            >
                              {erroLinha}
                            </p>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}

          {erro && erro.campos.length === 0 ? (
            <p role="alert" aria-live="polite" className="text-sm text-destructive">
              {erro.mensagem}
            </p>
          ) : null}
          <Button type="submit" disabled={pendente || somenteLeitura}>
            {pendente ? (
              <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
            ) : (
              <CheckIcon aria-hidden="true" />
            )}
            Salvar disponibilidade
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
