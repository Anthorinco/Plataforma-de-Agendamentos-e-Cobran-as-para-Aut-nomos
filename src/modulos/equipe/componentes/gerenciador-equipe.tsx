"use client";

import { LoaderCircleIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { ErroActionDTO } from "@/compartilhado/contratos-action";
import { converterErrosPorCampo } from "@/compartilhado/erros-formulario";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { Button } from "@/componentes/ui/button";
import { Input } from "@/componentes/ui/input";
import { Label } from "@/componentes/ui/label";
import { EditorGrade } from "@/modulos/agenda/componentes/editor-grade";
import { EditorBloqueios } from "@/modulos/agenda/componentes/editor-bloqueios";
import { salvarMembroEquipeAction } from "@/modulos/equipe/acoes";
import type { MembroEquipeDTO } from "@/modulos/equipe/contratos";
import type { ServicoDTO } from "@/modulos/servicos/contratos";

type Props = Readonly<{
  iniciais: readonly MembroEquipeDTO[];
  servicos: readonly ServicoDTO[];
  somenteLeitura: boolean;
  fusoHorario: string;
}>;

function FormularioMembro({
  membro,
  servicos,
  somenteLeitura,
  aoSalvar,
  aoFechar,
}: Readonly<{
  membro: MembroEquipeDTO | null;
  servicos: readonly ServicoDTO[];
  somenteLeitura: boolean;
  aoSalvar: (equipe: readonly MembroEquipeDTO[], nome: string) => void;
  aoFechar: () => void;
}>) {
  const [todosServicos, setTodosServicos] = useState(
    membro?.atendeTodosServicos ?? true,
  );
  const [gradeCompartilhada, setGradeCompartilhada] = useState(
    membro?.usaGradeDoPerfil ?? true,
  );
  const [erro, setErro] = useState<ErroActionDTO | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const erros = converterErrosPorCampo(erro);
  const desabilitado = somenteLeitura || pendente;

  function salvar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const nome = String(dados.get("nome") ?? "").trim();
    setErro(null);
    iniciarTransicao(async () => {
      try {
        const resultado = await salvarMembroEquipeAction({
          membroEquipeId: membro?.id ?? null,
          nome,
          ativo: dados.get("ativo") === "on",
          atendeTodosServicos: todosServicos,
          usaGradeDoPerfil: gradeCompartilhada,
          servicoIds: todosServicos
            ? []
            : dados.getAll("servicoIds").map(String),
        });
        if (!resultado.sucesso) {
          setErro(resultado.erro);
          return;
        }
        aoSalvar(resultado.dados, nome);
        toast.success(
          "Profissional salvo. As escolhas do site e do WhatsApp foram atualizadas.",
        );
      } catch {
        setErro({
          codigo: "ERRO_INTERNO",
          mensagem: "Não foi possível salvar o profissional. Tente novamente.",
          campos: [],
        });
      }
    });
  }

  return (
    <form
      onSubmit={salvar}
      className="grid gap-4 rounded-lg border bg-card p-4 sm:p-5"
    >
      <h2 className="font-display text-lg font-semibold">
        {membro ? "Dados do profissional" : "Adicionar profissional"}
      </h2>
      <div className="grid gap-2">
        <Label htmlFor="nome-equipe">Nome exibido ao cliente</Label>
        <Input
          id="nome-equipe"
          name="nome"
          defaultValue={membro?.nome ?? ""}
          required
          minLength={2}
          maxLength={120}
          disabled={desabilitado}
          aria-invalid={Boolean(erros.nome)}
          aria-describedby={erros.nome ? "erro-nome-equipe" : undefined}
          autoComplete="off"
        />
        {erros.nome ? (
          <p id="erro-nome-equipe" className="text-sm text-destructive">
            {erros.nome[0]}
          </p>
        ) : null}
      </div>
      <fieldset disabled={desabilitado} className="grid gap-3 text-sm">
        <legend className="mb-2 font-medium">Serviços atendidos</legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={todosServicos}
            onChange={(evento) => setTodosServicos(evento.target.checked)}
            className="size-4 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
          />
          Atende todos os serviços do estabelecimento
        </label>
        {!todosServicos ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {servicos.map((servico) => (
              <label
                key={servico.id}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 hover:bg-accent"
              >
                <input
                  type="checkbox"
                  name="servicoIds"
                  value={servico.id}
                  defaultChecked={membro?.servicoIds.includes(servico.id)}
                  className="size-4 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span className="min-w-0 break-words">
                  {servico.nome}
                  {!servico.ativo ? " (inativo)" : ""}
                </span>
              </label>
            ))}
            {!servicos.length ? (
              <p className="text-muted-foreground">
                Cadastre os serviços em{" "}
                <Link href="/painel/servicos" className="underline">
                  Serviços
                </Link>{" "}
                primeiro.
              </p>
            ) : null}
          </div>
        ) : null}
        {erros.servicoIds ? (
          <p className="text-destructive">{erros.servicoIds[0]}</p>
        ) : null}
      </fieldset>
      <fieldset disabled={desabilitado} className="grid gap-2 text-sm">
        <legend className="mb-2 font-medium">Disponibilidade</legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={gradeCompartilhada}
            onChange={(evento) => setGradeCompartilhada(evento.target.checked)}
            className="size-4 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
          />
          Usar os horários semanais do estabelecimento
        </label>
        <p className="text-muted-foreground">
          {gradeCompartilhada
            ? "Os horários acompanham a grade configurada na Agenda. Você pode adicionar bloqueios individuais abaixo."
            : "Salve os dados e configure os horários próprios abaixo. Sem uma grade preenchida, este profissional não terá horários disponíveis."}
        </p>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            name="ativo"
            type="checkbox"
            defaultChecked={membro?.ativo ?? true}
            className="size-4 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
          />
          Disponível para novos agendamentos
        </label>
        <p className="text-muted-foreground">
          Desativar remove a opção do site e do bot. As reservas já marcadas
          permanecem com este profissional.
        </p>
      </fieldset>
      {erro ? <ErroConteudo erro={erro} /> : null}
      <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={aoFechar}
          disabled={pendente}
        >
          Fechar
        </Button>
        <Button type="submit" disabled={desabilitado}>
          {pendente ? (
            <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
          ) : null}
          {pendente ? "Salvando…" : "Salvar profissional"}
        </Button>
      </div>
    </form>
  );
}

export function GerenciadorEquipe({
  iniciais,
  servicos,
  somenteLeitura,
  fusoHorario,
}: Props) {
  const [equipe, setEquipe] = useState(iniciais);
  const [selecionadoId, setSelecionadoId] = useState<string | null | undefined>(
    undefined,
  );
  const membro = equipe.find(({ id }) => id === selecionadoId) ?? null;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          O cliente poderá escolher quem atende ou agendar sem preferência. Cada
          profissional tem sua própria disponibilidade.
        </p>
        <Button
          disabled={somenteLeitura}
          onClick={() => setSelecionadoId(null)}
        >
          <PlusIcon aria-hidden="true" />
          Adicionar profissional
        </Button>
      </div>
      <div className="divide-y rounded-lg border bg-card">
        {equipe.length ? (
          equipe.map((pessoa) => (
            <div
              key={pessoa.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold">
                  {pessoa.nome}
                  <span className="ml-2 inline-block rounded border px-1.5 py-0.5 align-middle text-xs font-normal text-muted-foreground">
                    {pessoa.ativo ? "Ativo" : "Inativo"}
                  </span>
                </p>
                <p className="mt-1 break-words text-sm text-muted-foreground">
                  {pessoa.atendeTodosServicos
                    ? "Todos os serviços"
                    : servicos
                        .filter(({ id }) => pessoa.servicoIds.includes(id))
                        .map(({ nome }) => nome)
                        .join(", ") || "Sem serviços disponíveis"}{" "}
                  ·{" "}
                  {pessoa.usaGradeDoPerfil
                    ? "Horários do estabelecimento"
                    : "Horários próprios"}
                </p>
              </div>
              <Button
                variant="outline"
                aria-label={`Configurar ${pessoa.nome}`}
                aria-expanded={selecionadoId === pessoa.id}
                onClick={() => setSelecionadoId(pessoa.id)}
              >
                Configurar
              </Button>
            </div>
          ))
        ) : (
          <div className="p-5">
            <h2 className="font-semibold">
              Cadastre quem atende no seu estabelecimento
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Adicione todos os profissionais, incluindo você, se também atende.
              Até o primeiro cadastro, o agendamento continua usando sua agenda
              atual.
            </p>
          </div>
        )}
      </div>
      {selecionadoId !== undefined ? (
        <FormularioMembro
          key={selecionadoId ?? "novo"}
          membro={membro}
          servicos={servicos}
          somenteLeitura={somenteLeitura}
          aoFechar={() => setSelecionadoId(undefined)}
          aoSalvar={(atualizada, nome) => {
            setEquipe(atualizada);
            setSelecionadoId(
              membro?.id ??
                atualizada.find((pessoa) => pessoa.nome === nome)?.id,
            );
          }}
        />
      ) : null}
      {membro ? (
        <section
          aria-label={`Disponibilidade de ${membro.nome}`}
          className="grid gap-4"
        >
          <h2 className="break-words font-display text-lg font-semibold">
            Horários e bloqueios de {membro.nome}
          </h2>
          {membro.usaGradeDoPerfil ? (
            <p className="text-sm text-muted-foreground">
              Usa a{" "}
              <Link
                href="/painel/agenda?aba=horarios"
                className="font-medium underline"
              >
                grade semanal do estabelecimento
              </Link>
              . Para definir horários próprios, desmarque essa opção e salve os
              dados acima.
            </p>
          ) : (
            <EditorGrade
              key={`grade-${membro.id}`}
              membroEquipeId={membro.id}
              gradeInicial={membro.grade}
              somenteLeitura={somenteLeitura}
            />
          )}
          <p className="text-sm text-muted-foreground">
            Os bloqueios abaixo afetam apenas {membro.nome}. Bloqueios
            cadastrados na Agenda afetam toda a equipe.
          </p>
          <EditorBloqueios
            key={`bloqueios-${membro.id}`}
            membroEquipeId={membro.id}
            bloqueiosIniciais={membro.bloqueios}
            fusoHorario={fusoHorario}
            somenteLeitura={somenteLeitura}
          />
        </section>
      ) : null}
    </div>
  );
}
