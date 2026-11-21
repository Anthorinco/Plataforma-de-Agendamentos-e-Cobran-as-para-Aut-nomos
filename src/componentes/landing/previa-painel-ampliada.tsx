"use client";

import { Maximize2Icon } from "lucide-react";
import Image from "next/image";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/componentes/ui/dialog";

type PreviaPainelAmpliadaProps = Readonly<{
  imagemClara: string;
  imagemEscura: string;
  alt: string;
}>;

export function PreviaPainelAmpliada({
  imagemClara,
  imagemEscura,
  alt,
}: PreviaPainelAmpliadaProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="hidden min-h-11 cursor-pointer items-center gap-1.5 text-xs font-semibold text-foreground underline underline-offset-4 transition-opacity hover:opacity-80 sm:inline-flex"
        >
          <Maximize2Icon className="size-3.5" aria-hidden="true" />
          Ampliar prévia
        </button>
      </DialogTrigger>
      <DialogContent className="w-[94vw] max-w-5xl p-4 sm:max-w-5xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="font-display text-lg">
            Prévia do painel agendaJá
          </DialogTitle>
          <DialogDescription>
            Dados ilustrativos mostrando confirmação de reservas pendentes,
            próximos atendimentos e resumo semanal.
          </DialogDescription>
        </DialogHeader>
        <div className="relative aspect-[8/5] w-full overflow-hidden rounded-lg border bg-muted">
          <Image
            src={imagemClara}
            alt={alt}
            fill
            sizes="94vw"
            className="object-contain dark:hidden"
          />
          <Image
            src={imagemEscura}
            alt={alt}
            fill
            sizes="94vw"
            className="hidden object-contain dark:block"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
