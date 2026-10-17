import "server-only";

import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import { obterPrisma } from "@/compartilhado/prisma";
import { assinaturaPermiteReservas } from "@/modulos/perfis/regras";

const POR_PAGINA = 30;

export async function listarClientesDoProfissional(pagina: number) {
  const perfil = await exigirPerfilProfissional(false);
  const prisma = await obterPrisma();
  const grupos = await prisma.reserva.groupBy({
    by: ["clienteTelefoneWhatsapp"],
    where: { perfilProfissionalId: perfil.id },
    _max: { criadoEm: true },
    orderBy: { _max: { criadoEm: "desc" } },
    skip: (pagina - 1) * POR_PAGINA,
    take: POR_PAGINA + 1,
  });
  const haProxima = grupos.length > POR_PAGINA;
  const telefones = grupos.slice(0, POR_PAGINA).map(({ clienteTelefoneWhatsapp }) => clienteTelefoneWhatsapp);
  const [reservasRecentes, atendimentos, observacoes] = await Promise.all([
    prisma.reserva.findMany({
      where: { perfilProfissionalId: perfil.id, clienteTelefoneWhatsapp: { in: telefones } },
      orderBy: { criadoEm: "desc" },
      distinct: ["clienteTelefoneWhatsapp"],
      select: { id: true, clienteNome: true, clienteTelefoneWhatsapp: true, criadoEm: true },
    }),
    prisma.reserva.groupBy({
      by: ["clienteTelefoneWhatsapp"],
      where: { perfilProfissionalId: perfil.id, clienteTelefoneWhatsapp: { in: telefones }, estado: "CONCLUIDA" },
      _count: { _all: true },
      _max: { inicio: true },
    }),
    prisma.clienteProfissional.findMany({
      where: { perfilProfissionalId: perfil.id, telefoneWhatsapp: { in: telefones } },
      select: { telefoneWhatsapp: true, observacoes: true },
    }),
  ]);
  const recentePorTelefone = new Map(reservasRecentes.map((reserva) => [reserva.clienteTelefoneWhatsapp, reserva]));
  const atendimentoPorTelefone = new Map(atendimentos.map((item) => [item.clienteTelefoneWhatsapp, item]));
  const notaPorTelefone = new Map(observacoes.map((item) => [item.telefoneWhatsapp, item.observacoes]));
  const limiteAtivo = new Date(Date.now() - 90 * 24 * 60 * 60_000);
  return {
    pagina,
    haProxima,
    fusoHorario: perfil.fusoHorario,
    clientes: telefones.flatMap((telefone) => {
      const recente = recentePorTelefone.get(telefone);
      if (!recente) return [];
      const atendimento = atendimentoPorTelefone.get(telefone);
      return [{
        id: recente.id,
        nome: recente.clienteNome,
        telefone,
        totalAtendimentos: atendimento?._count._all ?? 0,
        ultimaVisita: atendimento?._max.inicio ?? null,
        ativo: Math.max(recente.criadoEm.getTime(), atendimento?._max.inicio?.getTime() ?? 0) >= limiteAtivo.getTime(),
        observacoes: notaPorTelefone.get(telefone) ?? "",
      }];
    }),
  };
}

export async function obterHistoricoCliente(reservaId: string) {
  const perfil = await exigirPerfilProfissional(false);
  const prisma = await obterPrisma();
  const referencia = await prisma.reserva.findFirst({
    where: { id: reservaId, perfilProfissionalId: perfil.id },
    select: { clienteTelefoneWhatsapp: true },
  });
  if (!referencia) return null;
  const [reservas, observacao] = await Promise.all([
    prisma.reserva.findMany({
      where: { perfilProfissionalId: perfil.id, clienteTelefoneWhatsapp: referencia.clienteTelefoneWhatsapp },
      orderBy: { inicio: "desc" },
      select: { id: true, clienteNome: true, inicio: true, estado: true, precoTotalCentavos: true, servicos: { select: { nome: true }, orderBy: { ordem: "asc" } } },
    }),
    prisma.clienteProfissional.findUnique({
      where: { perfilProfissionalId_telefoneWhatsapp: { perfilProfissionalId: perfil.id, telefoneWhatsapp: referencia.clienteTelefoneWhatsapp } },
      select: { observacoes: true },
    }),
  ]);
  return { telefone: referencia.clienteTelefoneWhatsapp, fusoHorario: perfil.fusoHorario, reservas, observacoes: observacao?.observacoes ?? "", somenteLeitura: !assinaturaPermiteReservas(perfil.assinatura, new Date()) };
}
