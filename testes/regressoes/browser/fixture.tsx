import { createRoot } from "react-dom/client";
import Link from "next/link";
import { FluxoReserva } from "@/modulos/agenda/componentes/fluxo-reserva";
import { ConsentimentoMetricas } from "@/componentes/metricas/consentimento-metricas";
import { BotaoPreferenciasMetricas } from "@/componentes/metricas/botao-preferencias-metricas";
import { ErroRotaPublica } from "@/componentes/publico/erro-rota-publica";
import { controle } from "./fronteiras";

const servico = { id: "servico", nome: "Corte", descricao: null, duracaoMinutos: 30, intervaloAposMinutos: 0, precoCentavos: 3000, regraCobranca: "PRESENCIAL" as const, valorSinalCentavos: null, tipoLocal: "ENDERECO_FIXO" as const, ativo: true };
const raiz = createRoot(document.getElementById("root")!);
if (location.pathname === "/formulario") {
  raiz.render(<FluxoReserva perfilSlug="studio" fusoHorario="America/Maceio" servicos={[servico]} turnstileSiteKey="chave-sintetica" />);
} else if (location.pathname === "/erro") {
  raiz.render(<ErroRotaPublica error={new Error("Falha temporária simulada")} retry={() => { controle.navegacao = "tentou-novamente"; }} />);
} else {
  raiz.render(<><ConsentimentoMetricas /><BotaoPreferenciasMetricas /><Link href="/p/studio">Agendar</Link></>);
}
