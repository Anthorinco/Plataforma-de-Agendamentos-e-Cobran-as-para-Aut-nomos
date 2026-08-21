"use client";

import { FlagIcon, LoaderCircleIcon } from "lucide-react";
import Script from "next/script";
import { useState, useTransition } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { Button } from "@/componentes/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/componentes/ui/dialog";
import { Input } from "@/componentes/ui/input";
import { Label } from "@/componentes/ui/label";
import { Textarea } from "@/componentes/ui/textarea";
import { denunciarAvaliacaoAction } from "@/modulos/avaliacoes/acoes";

type DenunciarAvaliacaoProps = Readonly<{
  avaliacaoId: string;
  turnstileSiteKey: string | null;
}>;

export function DenunciarAvaliacao({
  avaliacaoId,
  turnstileSiteKey,
}: DenunciarAvaliacaoProps) {
  const [pendente, iniciarTransicao] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [protocolo, setProtocolo] = useState<string | null>(null);

  function enviar(formData: FormData) {
    setErro(null);
    iniciarTransicao(async () => {
      try {
        const resultado = await denunciarAvaliacaoAction({
          avaliacaoId,
          emailContato: String(formData.get("emailContato") ?? "").trim(),
          motivo: String(formData.get("motivo") ?? "").trim(),
          tokenTurnstile: String(
            formData.get("cf-turnstile-response") ?? "",
          ),
        });
        if (!resultado.sucesso) {
          setErro(resultado.erro.mensagem);
          return;
        }
        setProtocolo(resultado.dados.protocolo);
      } catch {
        setErro("Não foi possível enviar a denúncia. Tente novamente.");
      }
    });
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="xs" className="text-muted-foreground">
          <FlagIcon aria-hidden="true" />
          Denunciar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Denunciar avaliação</DialogTitle>
          <DialogDescription>
            O conteúdo não será removido automaticamente. A equipe receberá o
            caso para análise.
          </DialogDescription>
        </DialogHeader>
        {protocolo ? (
          <Alert aria-live="polite">
            <AlertTitle>Denúncia recebida</AlertTitle>
            <AlertDescription>Guarde o protocolo {protocolo}.</AlertDescription>
          </Alert>
        ) : (
          <form action={enviar} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor={`email-${avaliacaoId}`}>Seu e-mail</Label>
              <Input
                id={`email-${avaliacaoId}`}
                name="emailContato"
                type="email"
                autoComplete="email"
                spellCheck={false}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`motivo-${avaliacaoId}`}>Motivo</Label>
              <Textarea
                id={`motivo-${avaliacaoId}`}
                name="motivo"
                minLength={3}
                maxLength={1000}
                required
              />
            </div>
            {turnstileSiteKey ? (
              <>
                <Script
                  src="https://challenges.cloudflare.com/turnstile/v0/api.js"
                  strategy="afterInteractive"
                />
                <div
                  className="cf-turnstile"
                  data-sitekey={turnstileSiteKey}
                  data-theme="auto"
                />
              </>
            ) : (
              <p className="text-sm text-destructive">
                A proteção contra robôs ainda não está configurada; a denúncia
                não pode ser enviada agora.
              </p>
            )}
            {erro ? (
              <p role="alert" aria-live="polite" className="text-sm text-destructive">
                {erro}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="submit" disabled={pendente || !turnstileSiteKey}>
                {pendente ? (
                  <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
                ) : null}
                Enviar denúncia
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
