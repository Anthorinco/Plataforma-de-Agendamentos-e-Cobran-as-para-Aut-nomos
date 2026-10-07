import { describe, expect, it } from "vitest";

import {
  formatarDataHora,
  formatarDinheiro,
  formatarDuracao,
  formatarHora,
} from "@/compartilhado/formatacao";

describe("formatacao de data, hora e valores", () => {
  const fuso = "America/Maceio"; // UTC-3

  it("formata valores monetarios em BRL", () => {
    expect(formatarDinheiro(3990)).toContain("39,90");
    expect(formatarDinheiro(35880)).toContain("358,80");
  });

  it("formata duracoes em horas e minutos", () => {
    expect(formatarDuracao(30)).toBe("30 min");
    expect(formatarDuracao(60)).toBe("1 h");
    expect(formatarDuracao(90)).toBe("1 h 30 min");
  });

  it("formata hora estritamente em formato 24 horas (HH:mm)", () => {
    // 20:00 UTC = 17:00 Maceió (tarde)
    expect(formatarHora("2026-09-25T20:00:00.000Z", fuso)).toBe("17:00");
    // 03:00 UTC = 00:00 Maceió (meia-noite)
    expect(formatarHora("2026-09-25T03:00:00.000Z", fuso)).toBe("00:00");
    // 12:30 UTC = 09:30 Maceió (manhã)
    expect(formatarHora("2026-09-25T12:30:00.000Z", fuso)).toBe("09:30");
    // 23:45 UTC = 20:45 Maceió (noite)
    expect(formatarHora("2026-09-25T23:45:00.000Z", fuso)).toBe("20:45");
  });

  it("formata data e hora estritamente em formato 24 horas sem AM/PM", () => {
    const formatadoTarde = formatarDataHora("2026-09-25T20:00:00.000Z", fuso);
    expect(formatadoTarde).toContain("17:00");
    expect(formatadoTarde).not.toMatch(/am|pm/i);

    const formatadoMeiaNoite = formatarDataHora("2026-09-25T03:00:00.000Z", fuso);
    expect(formatadoMeiaNoite).toContain("00:00");
    expect(formatadoMeiaNoite).not.toMatch(/am|pm/i);
  });
});
