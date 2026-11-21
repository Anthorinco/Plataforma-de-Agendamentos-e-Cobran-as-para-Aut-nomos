export const EMAIL_SUPORTE =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "agendajahubb7.com@gmail.com";

export const MAILTO_SUPORTE = `mailto:${EMAIL_SUPORTE}`;

export const HORARIO_SUPORTE_CURTO =
  "Seg a sex, 09h às 18h (horário de Brasília)";

export const HORARIO_SUPORTE_COMPLETO =
  "Segunda a sexta-feira, das 09h às 18h (horário de Brasília)";
