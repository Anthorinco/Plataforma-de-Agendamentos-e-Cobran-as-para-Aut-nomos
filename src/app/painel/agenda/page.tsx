import { AlertTriangleIcon, DownloadIcon } from "lucide-react";
import Link from "next/link";

import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { Button } from "@/componentes/ui/button";
import {
  listarMeusBloqueiosAgendaAction,
  listarMinhaAgendaAction,
  obterMinhaGradeSemanalAction,
} from "@/modulos/agenda/acoes";
import { obterIntervaloSemanaNoFuso } from "@/modulos/agenda/calendario";
import { obterHojeNoFuso } from "@/modulos/agenda/calendario";
import {
  AgendaProfissional,
} from "@/modulos/agenda/componentes/agenda-profissional";
import { normalizarAbaAgenda } from "@/modulos/agenda/abas";
import { obterMinhaAssinaturaAction } from "@/modulos/assinaturas/acoes";
import { obterMeuPerfilProfissionalAction } from "@/modulos/perfis/acoes";
import { listarMinhaEquipeAction } from "@/modulos/equipe/acoes";
import { auth } from "@clerk/nextjs/server";

export const dynamic = "force-dynamic";

type PaginaAgendaProps = Readonly<{
  searchParams: Promise<{ aba?: string | string[] }>;
}>;

export default async function PaginaAgenda({ searchParams }: PaginaAgendaProps) {
  await auth.protect();
  const parametros = await searchParams;
  const abaInicial = normalizarAbaAgenda(
    Array.isArray(parametros.aba) ? parametros.aba[0] : parametros.aba,
  );
  const perfil = await obterMeuPerfilProfissionalAction();
  const contextoInicial = resolverContextoPainel({ perfil });

  if (contextoInicial.estado === "ERRO") {
    return (
      <>
        <CabecalhoPagina titulo="Agenda" descricao="Organize reservas e sua disponibilidade." />
        <ErroConteudo erro={contextoInicial.erro} />
      </>
    );
  }

  if (contextoInicial.estado === "SEM_PERFIL") {
    return (
      <>
        <CabecalhoPagina titulo="Agenda" descricao="Organize reservas e sua disponibilidade." />
        <Alert>
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Crie seu perfil profissional primeiro</AlertTitle>
          <AlertDescription>
            A agenda e a grade semanal são liberadas após o cadastro inicial do perfil.{" "}
            <Link className="font-semibold underline" href="/painel/perfil">
              Criar perfil agora
            </Link>
          </AlertDescription>
        </Alert>
      </>
    );
  }

  const intervaloSemana = obterIntervaloSemanaNoFuso(
    contextoInicial.perfil.fusoHorario,
    new Date(),
  );

  const [resumo, grade, bloqueios, assinatura, equipe] = await Promise.all([
    listarMinhaAgendaAction({
      inicio: intervaloSemana.inicio.toISOString(),
      fim: intervaloSemana.fim.toISOString(),
      estados: [],
    }),
    obterMinhaGradeSemanalAction(),
    listarMeusBloqueiosAgendaAction({
      inicio: intervaloSemana.inicio.toISOString(),
      fim: intervaloSemana.fim.toISOString(),
    }),
    obterMinhaAssinaturaAction(),
    listarMinhaEquipeAction(),
  ]);

  if (!resumo.sucesso) {
    return (
      <>
        <CabecalhoPagina titulo="Agenda" descricao="Organize reservas e sua disponibilidade." />
        <ErroConteudo erro={resumo.erro} />
      </>
    );
  }

  if (!grade.sucesso) {
    return (
      <>
        <CabecalhoPagina titulo="Agenda" descricao="Organize reservas e sua disponibilidade." />
        <ErroConteudo erro={grade.erro} />
      </>
    );
  }

  if (!bloqueios.sucesso) {
    return (
      <>
        <CabecalhoPagina titulo="Agenda" descricao="Organize reservas e sua disponibilidade." />
        <ErroConteudo erro={bloqueios.erro} />
      </>
    );
  }

  if (!assinatura.sucesso) {
    return (
      <>
        <CabecalhoPagina titulo="Agenda" descricao="Organize reservas e sua disponibilidade." />
        <ErroConteudo erro={assinatura.erro} />
      </>
    );
  }

  const contexto = resolverContextoPainel({ perfil, assinatura });
  if (contexto.estado !== "PRONTO") {
    return null;
  }
  if (!equipe.sucesso) {
    return (
      <>
        <CabecalhoPagina titulo="Agenda" descricao="Veja reservas e a disponibilidade da sua equipe." />
        <ErroConteudo erro={equipe.erro} />
      </>
    );
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Agenda"
        descricao="Veja reservas por semana, responda clientes e controle sua disponibilidade."
        acao={<Button asChild size="sm" variant="outline"><a href={`/api/painel/agenda.csv?mes=${obterHojeNoFuso(contexto.perfil.fusoHorario, new Date()).slice(0, 7)}`}><DownloadIcon aria-hidden="true" /> Exportar CSV do mês (planilha do Excel)</a></Button>}
      />
      {contexto.somenteLeitura ? (
        <Alert className="mb-5" variant="warning">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertTitle>Somente leitura</AlertTitle>
          <AlertDescription>
            As reservas continuam visíveis, mas alterações estão bloqueadas.
            {" "}<Link href="/painel/assinatura" className="font-semibold underline">Ver meu plano</Link>
          </AlertDescription>
        </Alert>
      ) : null}
      <AgendaProfissional
        membrosEquipe={equipe.dados.map(({ id, nome }) => ({ id, nome }))}
        resumoInicial={resumo.dados}
        gradeInicial={grade.dados}
        bloqueiosIniciais={bloqueios.dados}
        inicioSemanaLocal={intervaloSemana.inicioLocal}
        fusoHorario={contexto.perfil.fusoHorario}
        somenteLeitura={contexto.somenteLeitura}
        abaInicial={abaInicial}
      />
    </>
  );
}
