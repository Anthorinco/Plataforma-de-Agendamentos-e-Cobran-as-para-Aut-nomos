import { describe, expect, it, vi } from "vitest";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";

vi.mock("@clerk/nextjs/server", () => ({ clerkMiddleware: vi.fn() }));
import { config } from "@/proxy";

describe("caminho direto do webhook WhatsApp", () => {
  it.each(["/api/webhooks/whatsapp", "/api/webhooks/whatsapp/", "/api/webhooks/whatsapp?origem=teste"])("não executa o login em %s", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url })).toBe(false);
  });
  it.each(["/painel", "/painel/integracoes", "/api/webhooks/mercadopago", "/api/cron/lembretes", "/api/webhooks/whatsapp-extra", "/api/webhooks/whatsapp/extra", "/__clerk/teste", "/trpc/teste"])("preserva o processamento de %s", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url })).toBe(true);
  });
});
