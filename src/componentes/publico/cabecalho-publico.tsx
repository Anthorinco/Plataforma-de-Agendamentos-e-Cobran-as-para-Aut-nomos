"use client";

import { MenuIcon } from "lucide-react";
import Link from "next/link";

import { BotaoTema } from "@/componentes/tema/botao-tema";
import { Marca } from "@/componentes/marca";
import { Button } from "@/componentes/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/componentes/ui/sheet";

type CabecalhoPublicoProps = Readonly<{
  autenticado?: boolean;
  exibirDiretorio?: boolean;
}>;

const linksBase = [
  { href: "/#jornada", rotulo: "Como funciona" },
  { href: "/#precos", rotulo: "Plano e preço" },
  { href: "/#duvidas", rotulo: "Dúvidas" },
] as const;

export function CabecalhoPublico({
  autenticado = false,
  exibirDiretorio = false,
}: CabecalhoPublicoProps) {
  const links = exibirDiretorio
    ? [
        ...linksBase,
        { href: "/profissionais", rotulo: "Barbearias e salões" } as const,
      ]
    : linksBase;

  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8 2xl:max-w-[1536px]">
        <div className="min-w-0 shrink-0">
          <Marca tamanho={24} className="sm:hidden" />
          <Marca tamanho={32} className="hidden sm:inline-flex" />
        </div>

        <nav
          className="hidden items-center gap-1 lg:flex"
          aria-label="Principal"
        >
          {links.map((link) => (
            <Button key={link.href} asChild variant="ghost">
              <Link href={link.href}>{link.rotulo}</Link>
            </Button>
          ))}
          <BotaoTema />
          {autenticado ? (
            <Button asChild>
              <Link href="/painel">Abrir painel</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/entrar">Entrar</Link>
              </Button>
              <Button asChild>
                <Link href="/cadastro">Criar meu perfil grátis</Link>
              </Button>
            </>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 lg:hidden">
          <BotaoTema />
          <Button
            asChild
            size="sm"
            className="min-h-11 px-2.5 text-xs font-semibold sm:px-3"
          >
            <Link href={autenticado ? "/painel" : "/cadastro"}>
              {autenticado ? "Painel" : "Criar perfil"}
            </Link>
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Abrir menu">
                <MenuIcon aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent className="w-[min(22rem,88vw)]">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <nav className="grid gap-1 px-4" aria-label="Menu móvel">
                {links.map((link) => (
                  <SheetClose asChild key={link.href}>
                    <Button
                      asChild
                      variant="ghost"
                      className="min-h-11 justify-start"
                    >
                      <Link href={link.href}>{link.rotulo}</Link>
                    </Button>
                  </SheetClose>
                ))}
                {autenticado ? (
                  <SheetClose asChild>
                    <Button asChild className="mt-2 min-h-11">
                      <Link href="/painel">Abrir painel</Link>
                    </Button>
                  </SheetClose>
                ) : (
                  <>
                    <SheetClose asChild>
                      <Button
                        asChild
                        variant="ghost"
                        className="min-h-11 justify-start"
                      >
                        <Link href="/entrar">Entrar</Link>
                      </Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button asChild className="mt-2 min-h-11">
                        <Link href="/cadastro">Criar meu perfil grátis</Link>
                      </Button>
                    </SheetClose>
                  </>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
