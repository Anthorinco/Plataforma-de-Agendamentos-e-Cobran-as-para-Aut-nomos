import { ClockIcon, MailIcon, ShieldCheckIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { criarMetadadosPagina } from "@/compartilhado/seo";
import {
  EMAIL_SUPORTE,
  HORARIO_SUPORTE_COMPLETO,
  MAILTO_SUPORTE,
} from "@/compartilhado/suporte";

import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { obterEstadoCabecalhoPublico } from "@/componentes/publico/estado-cabecalho-publico";
import { RodapePublico } from "@/componentes/publico/rodape-publico";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";

export const metadata: Metadata = criarMetadadosPagina({
  caminho: "/contato",
  titulo: "Contato e Suporte",
  descricao:
    "Fale com a equipe do agendaJá. Informações de contato, suporte técnico e atendimento aos assinantes.",
});

export default async function PaginaContato() {
  const estadoCabecalho = await obterEstadoCabecalhoPublico();

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col justify-between">
      <CabecalhoPublico {...estadoCabecalho} />

      <main id="conteudo-principal" className="flex-1 py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <header className="border-b pb-8 text-center sm:text-left">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              Fale conosco
            </h1>
            <p className="mt-4 text-base text-muted-foreground">
              Estamos aqui para ajudar com seu perfil, agendamentos e assinatura.
            </p>
          </header>

          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            <Card className="border bg-card">
              <CardHeader>
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MailIcon className="size-5" aria-hidden="true" />
                </div>
                <CardTitle className="mt-3 text-lg font-bold">
                  Suporte por e-mail
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Para suporte técnico, dúvidas sobre assinaturas, cancelamento
                  ou faturamento:
                </p>
                <p className="pt-2 font-medium text-foreground">
                  <a
                    href={MAILTO_SUPORTE}
                    className="text-primary hover:underline text-base"
                  >
                    {EMAIL_SUPORTE}
                  </a>
                </p>
                <p className="text-xs text-muted-foreground">
                  Respondemos em horário comercial durante dias úteis.
                </p>
              </CardContent>
            </Card>

            <Card className="border bg-card">
              <CardHeader>
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ClockIcon className="size-5" aria-hidden="true" />
                </div>
                <CardTitle className="mt-3 text-lg font-bold">
                  Horário de atendimento
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>Atendimento aos assinantes e profissionais:</p>
                <ul className="space-y-1 pt-1 font-medium text-foreground">
                  <li>{HORARIO_SUPORTE_COMPLETO}</li>
                </ul>
                <p className="text-xs text-muted-foreground">
                  Mensagens enviadas fora do horário comercial são respondidas no dia útil seguinte.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="mt-10 rounded-xl border bg-muted/20 p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <div className="hidden sm:flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ShieldCheckIcon className="size-5" aria-hidden="true" />
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-xl font-bold text-foreground">
                  Sobre a Plataforma agendaJá
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  O <strong className="text-foreground">agendaJá</strong> é uma
                  plataforma de agendamento online para barbearias e salões
                  de beleza em todo o Brasil.
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  As assinaturas do agendaJá são intermediadas pela infraestrutura do{" "}
                  <strong className="text-foreground">Mercado Pago</strong>. Os pagamentos de
                  atendimentos agendados por clientes são acertados diretamente com o
                  profissional via Pix com conferência manual.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 text-center sm:flex-row">
            <Button asChild variant="outline" size="lg">
              <Link href="/#precos">Ver detalhes do plano</Link>
            </Button>
          </div>
        </div>
      </main>

      <RodapePublico />
    </div>
  );
}
