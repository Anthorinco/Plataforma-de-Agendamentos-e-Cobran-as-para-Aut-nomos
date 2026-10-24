import { useEffect, type ComponentProps } from "react";
import type { CriarReservaInput } from "@/modulos/agenda/contratos";

export const controle = {
  modo: "logico" as "logico" | "rede" | "pendente" | "sucesso",
  chamadas: [] as CriarReservaInput[],
  navegacao: "",
  concluir: () => {},
};
declare global { interface Window { regressao: typeof controle; } }
window.regressao = controle;
export const usePathname = () => location.pathname;
export const useRouter = () => ({ push: (url: string) => { controle.navegacao = url; } });
export const CabecalhoPublico = () => null;
export const RodapePublico = () => null;

// Simula a fronteira Next/Script. Nunca baixa nem executa código de terceiros.
export default function Script({ src, id, onReady }: { src?: string; id?: string; onReady?: () => void }) {
  useEffect(() => { onReady?.(); }, [onReady]);
  return <script type="application/json" data-script-src={src} id={id} />;
}
export function Link({ href, children, onClick, ...props }: ComponentProps<"a">) {
  return <a href={href} {...props} onClick={(evento) => {
    onClick?.(evento);
    // Simula a navegação SPA do Next. O listener real de métricas deve interceptar
    // antes disto e forçar documento novo, descarregando os scripts antigos.
    if (!evento.defaultPrevented && href) { evento.preventDefault(); history.pushState(null, "", href); }
  }}>{children}</a>;
}
export async function calcularHorariosDisponiveisAction() {
  return { sucesso: true, dados: [{ inicio: "2026-10-24T20:00:00Z", fim: "2026-10-24T20:30:00Z", duracaoAtendimentoMinutos: 30, duracaoOcupacaoAgendaMinutos: 30, precoTotalCentavos: 3000, valorAntecipadoCentavos: 0 }] };
}
export async function criarReservaAction(input: CriarReservaInput) {
  controle.chamadas.push(input);
  if (controle.modo === "rede") throw new Error("Falha de rede simulada");
  if (controle.modo === "pendente") await new Promise<void>((resolve) => { controle.concluir = resolve; });
  if (controle.modo === "sucesso") return { sucesso: true, dados: { tokenPublico: "token-de-teste" } };
  return { sucesso: false, erro: { codigo: "DADOS_INVALIDOS", mensagem: "Confira os dados do cliente.", campos: [{ campo: "cliente", mensagens: ["Confira o nome informado."] }] } };
}
