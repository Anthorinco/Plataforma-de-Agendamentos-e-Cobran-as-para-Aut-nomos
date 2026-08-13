import type { DataHoraISO } from "@/compartilhado/contratos-action";

export type ObterAtalhoWhatsappInput =
  | Readonly<{
      origem: "CLIENTE";
      tokenReserva: string;
      reservaId: null;
      destinatario: "PROFISSIONAL";
    }>
  | Readonly<{
      origem: "PROFISSIONAL";
      tokenReserva: null;
      reservaId: string;
      destinatario: "CLIENTE";
    }>;

export type AtalhoWhatsappDTO = Readonly<{
  url: string;
  telefone: string;
  mensagem: string;
}>;

export type ProcessarLembretesInput = Readonly<{
  executadoEm: DataHoraISO;
}>;

export type ProcessarLembretesOutput = Readonly<{
  examinadas: number;
  agendadas: number;
  ignoradas: number;
  falhas: number;
}>;
