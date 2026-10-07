import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon } from "lucide-react";

import { BotaoTema } from "@/componentes/tema/botao-tema";
import { Marca } from "@/componentes/marca";

export function ShellAutenticacao({
  cadastro = false,
  children,
}: Readonly<{ cadastro?: boolean; children: ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Marca />
        <BotaoTema />
      </header>
      <main
        id="conteudo-principal"
        className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-2 lg:gap-20"
      >
        <div className="max-w-md">
          <Link
            href="/"
            className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
            Voltar ao site
          </Link>
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {cadastro
              ? "Seu próximo atendimento começa aqui."
              : "Sua rotina começa pelo próximo horário."}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {cadastro
              ? "Crie sua conta, apresente seus serviços e compartilhe um link para receber pedidos de horário."
              : "Entre para conferir pedidos, organizar os horários e acompanhar o que precisa da sua confirmação."}
          </p>
          {cadastro ? (
            <p className="mt-6 border-l-2 border-primary pl-4 text-sm leading-relaxed text-muted-foreground">
              Seu teste de 14 dias começa ao salvar o perfil profissional. Sem
              cartão para começar.
            </p>
          ) : null}
        </div>
        <div className="auth-form min-w-0 justify-self-center w-full max-w-[25rem]">
          {children}
        </div>
      </main>
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap gap-5 px-4 py-6 text-sm text-muted-foreground sm:px-6">
        <Link href="/termos" className="hover:underline">
          Termos de uso
        </Link>
        <Link href="/privacidade" className="hover:underline">
          Privacidade
        </Link>
        <Link href="/contato" className="hover:underline">
          Precisa de ajuda?
        </Link>
      </footer>
    </div>
  );
}
