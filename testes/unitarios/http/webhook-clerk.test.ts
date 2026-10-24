import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  excluirPerfil: vi.fn(),
  verify: vi.fn(),
  prisma: {
    perfilProfissional: {
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
    reserva: {
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    historicoReserva: {
      deleteMany: vi.fn(),
    },
    $executeRawUnsafe: vi.fn(),
    $transaction: vi.fn(async (cb: (tx: unknown) => unknown) => cb(dependencias.prisma)),
  },
}));

vi.mock("svix", () => ({
  Webhook: class {
    verify() {
      return dependencias.verify();
    }
  },
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => dependencias.prisma,
}));

import { POST } from "@/app/api/webhooks/clerk/route";
import { excluirPerfilProfissionalPorClerkId } from "@/modulos/perfis/excluir-perfil";

describe("Webhook do Clerk - Exclusão de contas e sincronização", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("CLERK_WEBHOOK_SECRET", "whsec_teste123456789");
  });

  it("retorna 503 quando CLERK_WEBHOOK_SECRET não está configurado", async () => {
    vi.stubEnv("CLERK_WEBHOOK_SECRET", "");

    const req = new Request("https://agendaja.test/api/webhooks/clerk", {
      method: "POST",
      body: JSON.stringify({ type: "user.deleted" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
    const data = await res.json();
    expect(data.erro).toContain("não configurado");
  });

  it("retorna 400 se os cabeçalhos do Svix estiverem ausentes", async () => {
    const req = new Request("https://agendaja.test/api/webhooks/clerk", {
      method: "POST",
      body: JSON.stringify({ type: "user.deleted" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.erro).toContain("Cabeçalhos de assinatura do Svix ausentes");
  });

  it("retorna 400 se a assinatura do Svix for inválida", async () => {
    dependencias.verify.mockImplementation(() => {
      throw new Error("Invalid signature");
    });

    const req = new Request("https://agendaja.test/api/webhooks/clerk", {
      method: "POST",
      headers: {
        "svix-id": "msg_123",
        "svix-timestamp": "1234567890",
        "svix-signature": "v1,invalida",
      },
      body: JSON.stringify({ type: "user.deleted" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.erro).toContain("Assinatura do webhook inválida");
  });

  it("processa evento user.deleted e chama exclusão do perfil", async () => {
    dependencias.verify.mockReturnValue({
      type: "user.deleted",
      data: { id: "user_clerk_999", deleted: true },
    });
    dependencias.prisma.perfilProfissional.findUnique.mockResolvedValue(null);

    const req = new Request("https://agendaja.test/api/webhooks/clerk", {
      method: "POST",
      headers: {
        "svix-id": "msg_123",
        "svix-timestamp": "1234567890",
        "svix-signature": "v1,valida",
      },
      body: JSON.stringify({
        type: "user.deleted",
        data: { id: "user_clerk_999", deleted: true },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.recebido).toBe(true);
    expect(dependencias.prisma.perfilProfissional.findUnique).toHaveBeenCalledWith({
      where: { clerkUsuarioId: "user_clerk_999" },
      select: { id: true, slug: true },
    });
  });

  it("ignora outros eventos retornando 200 sem excluir", async () => {
    dependencias.verify.mockReturnValue({
      type: "user.created",
      data: { id: "user_clerk_999" },
    });

    const req = new Request("https://agendaja.test/api/webhooks/clerk", {
      method: "POST",
      headers: {
        "svix-id": "msg_123",
        "svix-timestamp": "1234567890",
        "svix-signature": "v1,valida",
      },
      body: JSON.stringify({
        type: "user.created",
        data: { id: "user_clerk_999" },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(dependencias.prisma.perfilProfissional.findUnique).not.toHaveBeenCalled();
  });
});

describe("excluirPerfilProfissionalPorClerkId", () => {
  it("retorna excluido: false quando o perfil não é encontrado", async () => {
    dependencias.prisma.perfilProfissional.findUnique.mockResolvedValue(null);

    const resultado = await excluirPerfilProfissionalPorClerkId("user_inexistente");
    expect(resultado).toEqual({ excluido: false });
    expect(dependencias.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("exclui reservas, históricos e perfil dentro de transação", async () => {
    dependencias.prisma.perfilProfissional.findUnique.mockResolvedValue({
      id: "perfil-123",
      slug: "barbeiro-teste",
    });
    dependencias.prisma.reserva.findMany.mockResolvedValue([
      { id: "reserva-1" },
      { id: "reserva-2" },
    ]);

    const resultado = await excluirPerfilProfissionalPorClerkId("user_existente");

    expect(resultado).toEqual({
      excluido: true,
      perfilId: "perfil-123",
      slug: "barbeiro-teste",
    });

    expect(dependencias.prisma.historicoReserva.deleteMany).toHaveBeenCalledWith({
      where: { reservaId: { in: ["reserva-1", "reserva-2"] } },
    });
    expect(dependencias.prisma.reserva.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["reserva-1", "reserva-2"] } },
    });
    expect(dependencias.prisma.perfilProfissional.delete).toHaveBeenCalledWith({
      where: { id: "perfil-123" },
    });
    expect(dependencias.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(dependencias.prisma.$executeRawUnsafe).toHaveBeenCalledWith("SET LOCAL app.permitir_exclusao_historico = 'true'");
    const ordem = [
      dependencias.prisma.$executeRawUnsafe,
      dependencias.prisma.historicoReserva.deleteMany,
      dependencias.prisma.reserva.deleteMany,
      dependencias.prisma.perfilProfissional.delete,
    ].map((operacao) => operacao.mock.invocationCallOrder.at(-1)!);
    expect(ordem).toEqual([...ordem].sort((a, b) => a - b));
  });
});
