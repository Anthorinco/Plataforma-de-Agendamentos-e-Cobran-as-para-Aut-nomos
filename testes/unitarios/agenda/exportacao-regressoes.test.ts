import { describe, expect, it, vi } from "vitest";
const d = vi.hoisted(() => ({ buscar: vi.fn() }));
vi.mock("@/compartilhado/prisma", () => ({ obterPrisma: () => ({ reserva: { findMany: d.buscar } }) }));
import { exportarAtendimentosCsv } from "@/modulos/agenda/exportacao";

describe("exportação preserva horários 24h", () => {
  it("exporta meia-noite e tarde no fuso do profissional sem AM/PM", async () => {
    d.buscar.mockResolvedValue(["2026-09-25T03:00:00Z", "2026-09-25T20:00:00Z"].map((inicio) => ({ inicio: new Date(inicio), membroEquipeNome: null, clienteNome: "Cliente", clienteTelefoneWhatsapp: "5579999999999", precoTotalCentavos: 3990, estado: "CONFIRMADA", servicos: [{ nome: "Corte", regraCobranca: "PRESENCIAL" }] })));
    const csv = await exportarAtendimentosCsv({ id: "perfil", fusoHorario: "America/Maceio" }, "2026-09");
    expect(csv).toContain('"25/09/2026";"00:00"');
    expect(csv).toContain('"25/09/2026";"17:00"');
    expect(csv).not.toMatch(/\b(?:AM|PM)\b/);
    expect(d.buscar).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ perfilProfissionalId: "perfil" }) }));
  });
});
