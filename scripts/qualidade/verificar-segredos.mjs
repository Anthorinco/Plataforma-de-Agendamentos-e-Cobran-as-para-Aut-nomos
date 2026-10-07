import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const atribuicoesSensiveis = [
  "CLERK_SECRET_KEY",
  "CLERK_WEBHOOK_SECRET",
  "CRON_SECRET",
  "EVOLUTION_API_KEY",
  "EVOLUTION_POSTGRES_PASSWORD",
  "CLOUDFLARED_TUNNEL_TOKEN",
  "EVOLUTION_SERVER_URL",
  "DATABASE_CONNECTION_URI",
  "AUTHENTICATION_API_KEY",
  "ORIGEM_HMAC_SECRET",
  "RESEND_API_KEY",
  "SENTRY_AUTH_TOKEN",
  "MERCADOPAGO_ACCESS_TOKEN",
  "MERCADOPAGO_WEBHOOK_SECRET",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "TURNSTILE_SECRET_KEY",
];

const padroesDiretos = [
  { nome: "chave privada", regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { nome: "segredo Stripe", regex: /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
  { nome: "token Mercado Pago", regex: /\b(?:APP_USR|TEST)-[A-Za-z0-9-]{30,}\b/g },
  { nome: "assinatura de webhook", regex: /\bwhsec_[A-Za-z0-9]{16,}\b/g },
  { nome: "segredo Clerk", regex: /\bsk_(?:live|test)_[A-Za-z0-9]{20,}\b/g },
  { nome: "segredo Resend", regex: /\bre_[A-Za-z0-9]{20,}\b/g },
  { nome: "segredo Google", regex: /\bGOCSPX-[A-Za-z0-9_-]{16,}\b/g },
  { nome: "token cloudflared", regex: /\beyJhIjoi[A-Za-z0-9_-]{40,}\b/g },
  { nome: "URI PostgreSQL preenchida", regex: /\bpostgres(?:ql)?:\/\/[^\s:@/]+:[^\s@/{}]+@[^\s/]+/g },
];

export function valorExemploSeguro(valor) {
  const limpo = valor.trim().replace(/^['"]|['"]$/g, "");
  return (
    limpo === "" ||
    limpo.includes("...") ||
    limpo.includes("<") ||
    limpo.includes("${") ||
    /(?:exemplo|example|usuario:senha|localhost)/i.test(limpo)
  );
}

function linhaDoIndice(texto, indice) {
  return texto.slice(0, indice).split("\n").length;
}

export function analisarTexto(texto) {
  const achados = [];

  for (const { nome, regex } of padroesDiretos) {
    regex.lastIndex = 0;
    for (const correspondencia of texto.matchAll(regex)) {
      if (nome === "URI PostgreSQL preenchida" &&
          (valorExemploSeguro(correspondencia[0]) || correspondencia[0].includes("@127.0.0.1:"))) continue;
      achados.push({ nome, linha: linhaDoIndice(texto, correspondencia.index ?? 0) });
    }
  }

  const nomes = atribuicoesSensiveis.join("|");
  const regexAtribuicao = new RegExp(`^(${nomes})[ \\t]*=[ \\t]*(.*)$`, "gm");
  for (const correspondencia of texto.matchAll(regexAtribuicao)) {
    if (!valorExemploSeguro(correspondencia[2]) && !correspondencia[2].trim().startsWith('"$')) {
      achados.push({
        nome: `valor preenchido em ${correspondencia[1]}`,
        linha: linhaDoIndice(texto, correspondencia.index ?? 0),
      });
    }
  }

  return achados;
}

const pastasIgnoradas = new Set([
  ".clerk",
  ".git",
  ".next",
  "node_modules",
  "playwright-report",
  "test-results",
]);

function arquivosVersionaveis(pasta = ".") {
  const arquivos = [];

  for (const entrada of readdirSync(pasta, { withFileTypes: true })) {
    if (entrada.isDirectory() && pastasIgnoradas.has(entrada.name)) continue;
    if (entrada.name.startsWith(".env") && entrada.name !== ".env.example") continue;
    if (entrada.name === ".keys") continue;

    const caminho = join(pasta, entrada.name);
    if (entrada.isDirectory()) {
      arquivos.push(...arquivosVersionaveis(caminho));
    } else if (entrada.isFile()) {
      arquivos.push(caminho.replace(/^\.\//, ""));
    }
  }

  return arquivos;
}

export function executarScanner() {
  const achados = [];

  for (const arquivo of arquivosVersionaveis()) {
    let tamanho;
    try {
      tamanho = statSync(arquivo).size;
    } catch {
      continue;
    }
    if (tamanho > 2_000_000 || arquivo.endsWith("package-lock.json")) continue;

    const conteudo = readFileSync(arquivo);
    if (conteudo.includes(0)) continue;

    const texto = conteudo.toString("utf8");
    for (const achado of analisarTexto(texto)) {
      achados.push(`${arquivo}:${achado.linha} (${achado.nome})`);
    }
  }

  if (achados.length > 0) {
    console.error("Possíveis segredos encontrados:");
    for (const achado of achados) console.error(`- ${achado}`);
    process.exitCode = 1;
    return;
  }

  console.log("Nenhum segredo conhecido foi encontrado em arquivos versionáveis.");
}

const executadoDiretamente =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (executadoDiretamente) executarScanner();
