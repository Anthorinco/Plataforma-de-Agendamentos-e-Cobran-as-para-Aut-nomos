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
        "https://api.stripe.com",
        "https://challenges.cloudflare.com",
        "https://*.sentry.io",
      ],
      "frame-src": [
        "'self'",
        "https://js.stripe.com",
        "https://challenges.cloudflare.com",
      ],
    },
  },
});

export const config = {
  matcher: [
    // Pula arquivos estáticos e internos do Next.js, executando nas demais rotas
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Sempre executa para rotas de API e auto-proxy do Clerk
    "/(api|trpc)(.*)",
    "/__clerk/:path*",
  ],
};
