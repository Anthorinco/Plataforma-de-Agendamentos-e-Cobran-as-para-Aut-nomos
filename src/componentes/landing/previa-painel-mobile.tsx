import { Marca } from "@/componentes/marca";
import { CabecalhoPagina } from "@/componentes/painel/cabecalho-pagina";
import { LinksNavegacaoPainel } from "@/componentes/painel/links-navegacao-painel";
import {
  ListaReservasPendentes,
  type ReservaPendenteVisual,
} from "@/modulos/agenda/componentes/lista-reservas-pendentes";
import {
  ProximosAtendimentos,
  type AtendimentoVisual,
} from "@/modulos/agenda/componentes/proximos-atendimentos";

const pendentes = [
  {
    id: "exemplo-pendente",
    inicio: "2026-10-05T13:00:00.000Z",
    cliente: { nome: "Rafael Nunes" },
    servicos: [{ nome: "Corte e barba" }],
    precoTotalCentavos: 6000,
    permissoes: { podeConfirmar: true, podeRecusar: true },
  },
] satisfies readonly ReservaPendenteVisual[];

const atendimentos = [
  {
    id: "exemplo-atendimento-1",
    inicio: "2026-10-05T17:00:00.000Z",
    cliente: { nome: "Marina Costa" },
    servicos: [{ nome: "Design de sobrancelhas" }],
    estado: "CONFIRMADA",
  },
  {
    id: "exemplo-atendimento-2",
    inicio: "2026-10-08T18:30:00.000Z",
    cliente: { nome: "Camila Rocha" },
    servicos: [{ nome: "Corte e escova" }],
    estado: "CONFIRMADA",
  },
] satisfies readonly AtendimentoVisual[];

const fusoHorario = "America/Maceio";

export function PreviaPainelMobile() {
  return (
    <div
      role="img"
      aria-label="Prévia ilustrativa do painel móvel com dados fictícios: uma reserva aguardando confirmação, dois próximos atendimentos e as seis opções da navegação atual"
      className="border-y bg-background text-foreground sm:hidden"
    >
      {/* A demonstração usa a apresentação real, sem foco, navegação ou ações. */}
      <div aria-hidden="true" inert>
        <div className="flex h-15 items-center justify-between border-b px-4">
          <Marca tamanho={24} />
          <span className="text-xs text-muted-foreground">Início</span>
        </div>
        <div className="bg-muted/20 px-4 py-6">
          <CabecalhoPagina
            nivelTitulo="h3"
            titulo="Olá, Studio Marina Costa"
            descricao="Resolva reservas pendentes e acompanhe os atendimentos da semana."
          />
          <ListaReservasPendentes
            reservas={pendentes}
            fusoHorario={fusoHorario}
            somenteLeitura={false}
            tituloId="previa-reservas-pendentes-titulo"
          />
          <ProximosAtendimentos
            reservas={atendimentos}
            fusoHorario={fusoHorario}
            prefetch={false}
          />
        </div>
        <div className="flex overflow-x-auto border-t bg-background/95 px-1">
          <LinksNavegacaoPainel caminho="/painel" compacto prefetch={false} />
        </div>
      </div>
    </div>
  );
}
