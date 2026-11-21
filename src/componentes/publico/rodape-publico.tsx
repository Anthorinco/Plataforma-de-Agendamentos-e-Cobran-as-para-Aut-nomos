import { ShieldCheckIcon } from "lucide-react";
import Link from "next/link";

import {
  EMAIL_SUPORTE,
  HORARIO_SUPORTE_CURTO,
  MAILTO_SUPORTE,
} from "@/compartilhado/suporte";
import { Marca } from "@/componentes/marca";
import { BotaoPreferenciasMetricas } from "@/componentes/metricas/botao-preferencias-metricas";

export function RodapePublico() {
  const anoAtual = new Date().getFullYear();

  return (
    <footer className="border-t bg-card text-card-foreground">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16 2xl:max-w-[1536px]">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-5">
          {/* Coluna da Marca */}
          <div className="space-y-4 lg:col-span-2">
            <Marca />
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Agendamentos online, Pix direto na conta do profissional e
              organização da rotina de barbearias e salões de beleza.
            </p>
            <div className="space-y-1.5 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <ShieldCheckIcon
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="font-medium text-foreground">
                  Assinatura da plataforma processada via Mercado Pago
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Os pagamentos dos serviços (Pix) são acertados e conferidos
                diretamente pelo profissional.
              </p>
            </div>
          </div>

          {/* Coluna Produto */}
          <div>
            <h3 className="text-sm font-semibold tracking-wider text-foreground uppercase">
              Produto
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  href="/#jornada"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Como funciona
                </Link>
              </li>
              <li>
                <Link
                  href="/#precos"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Plano e preço
                </Link>
              </li>
              <li>
                <Link
                  href="/#duvidas"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Dúvidas frequentes
                </Link>
              </li>
              <li>
                <Link
                  href="/profissionais"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Barbearias e salões
                </Link>
              </li>
              <li>
                <Link
                  href="/cadastro"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Criar meu perfil grátis
                </Link>
              </li>
            </ul>
          </div>

          {/* Coluna Legal / Mercado Pago Compliance */}
          <div>
            <h3 className="text-sm font-semibold tracking-wider text-foreground uppercase">
              Legal e políticas
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  href="/termos"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Termos de uso
                </Link>
              </li>
              <li>
                <Link
                  href="/privacidade"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Política de privacidade
                </Link>
              </li>
              <li>
                <Link
                  href="/reembolso"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Cancelamento e reembolso
                </Link>
              </li>
              <li>
                <BotaoPreferenciasMetricas />
              </li>
            </ul>
          </div>

          {/* Coluna Atendimento */}
          <div>
            <h3 className="text-sm font-semibold tracking-wider text-foreground uppercase">
              Atendimento
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  href="/contato"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Fale conosco
                </Link>
              </li>
              <li>
                <a
                  href={MAILTO_SUPORTE}
                  className="break-all text-muted-foreground transition-colors hover:text-foreground"
                >
                  {EMAIL_SUPORTE}
                </a>
              </li>
              <li className="text-xs text-muted-foreground">
                Atendimento: {HORARIO_SUPORTE_CURTO}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t pt-8 text-xs text-muted-foreground sm:flex-row">
          <p>
            © {anoAtual} <span translate="no">agendaJá</span>. Todos os direitos
            reservados.
          </p>
          <p className="text-center sm:text-right">
            Agendamentos e controle da rotina para barbearias e salões.
          </p>
        </div>
      </div>
    </footer>
  );
}
