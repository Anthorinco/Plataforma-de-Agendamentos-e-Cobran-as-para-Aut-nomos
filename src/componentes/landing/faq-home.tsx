import { ChevronDownIcon } from "lucide-react";

const perguntasFrequentes = [
  {
    pergunta: "O valor do plano é por estabelecimento ou por profissional?",
    resposta:
      "O valor é fixo por estabelecimento. Você pode cadastrar sua equipe em Painel → Equipe com múltiplos profissionais, serviços próprios, horários e bloqueios individuais, sem cobrança extra por cadeira.",
  },
  {
    pergunta: "Meu cliente precisa baixar aplicativo ou criar conta?",
    resposta:
      "Não. Basta abrir o seu link pela bio do Instagram ou pelo WhatsApp no navegador do celular, escolher o serviço, o profissional e o horário disponível para enviar o pedido.",
  },
  {
    pergunta: "O agendaJá cobra comissão por atendimento ou retém o Pix?",
    resposta:
      "Não cobramos comissão nem taxas sobre os serviços. Quando houver sinal ou pagamento antecipado, o Pix vai direto para a sua conta e você confere no banco antes de confirmar a reserva.",
  },
  {
    pergunta: "Como funcionam os 14 dias grátis, o reembolso e o cancelamento?",
    resposta:
      "Os 14 dias grátis começam a partir do primeiro salvamento do seu perfil, sem pedir cartão de crédito. Se assinar depois do teste, você conta com garantia de 7 dias conforme o Código de Defesa do Consumidor e pode cancelar a renovação pelo painel sem multa.",
  },
  {
    pergunta: "Preciso de CNPJ para usar a plataforma?",
    resposta:
      "Não. O agendaJá atende tanto profissionais autônomos quanto barbearias e salões de beleza com CNPJ.",
  },
  {
    pergunta: "Como funcionam os lembretes e a integração com WhatsApp?",
    resposta:
      "O sistema envia lembretes automáticos por e-mail para ajudar a reduzir faltas, disponibiliza seu link pronto para o WhatsApp e oferece integração opcional de atendimento pelo WhatsApp configurável no painel.",
  },
] as const;

export function FaqHome() {
  return (
    <section id="duvidas" className="border-t bg-muted/20">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12 lg:px-8">
        <div data-home-reveal>
          <h2 className="text-balance font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Dúvidas frequentes
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
            Respostas diretas sobre equipe, Pix, funcionamento para seus clientes
            e condições da assinatura.
          </p>
        </div>

        <div
          data-home-reveal
          className="divide-y rounded-xl border bg-card px-5 sm:px-6"
        >
          {perguntasFrequentes.map((item) => (
            <details key={item.pergunta} className="group py-1">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-left font-display text-base font-semibold tracking-tight text-foreground [&::-webkit-details-marker]:hidden">
                <span>{item.pergunta}</span>
                <ChevronDownIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="pb-4 pr-6 text-sm leading-relaxed text-muted-foreground">
                {item.resposta}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
