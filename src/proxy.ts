import { clerkMiddleware } from "@clerk/nextjs/server";

export default clerkMiddleware({
  contentSecurityPolicy: {
    strict: true,
    reportOnly: true,
    directives: {
      "default-src": ["'self'"],
      "base-uri": ["'self'"],
      "form-action": ["'self'"],
      "frame-ancestors": ["'none'"],
      "object-src": ["'none'"],
      "style-src": ["'self'", "'unsafe-inline'"],
      "img-src": ["'self'", "blob:", "data:", "https:"],
      "font-src": ["'self'", "data:"],
      "connect-src": [
        "'self'",
        "https://api.mercadopago.com",
        "https://*.mercadopago.com",
        "https://challenges.cloudflare.com",
        "https://*.sentry.io",
      ],
      "frame-src": [
        "'self'",
        "https://www.mercadopago.com",
        "https://*.mercadopago.com",
        "https://challenges.cloudflare.com",
      ],
    },
  },
});

export const config = {
  matcher: [
    // O webhook WhatsApp autentica o segredo da instância na própria rota.
    // Evita executar Clerk e gerar CSP para cada mensagem recebida.
    "/((?!api/webhooks/whatsapp/?$|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Preserva as demais APIs e o auto-proxy do Clerk.
    "/api/((?!webhooks/whatsapp/?$).*)",
    "/trpc(.*)",
    "/__clerk/:path*",
  ],
};
