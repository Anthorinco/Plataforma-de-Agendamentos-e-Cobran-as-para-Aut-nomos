#!/usr/bin/env node
// ==============================================================================
// Script de Teste de Estresse e Desempenho Real na VPS Always Free
// Projeto: AgendaJá
// ==============================================================================

import { execSync } from "node:child_process";

const VPS_IP = "134.65.28.50";
const SSH_KEY = ".keys/ssh-key-2026-08-16.key";
const TUNNEL_URL = "https://orange-better-spirits-fashion.trycloudflare.com";
const API_KEY = "***EVOLUTION_API_KEY_REMOVIDA***";

console.log("================================================================================");
console.log("🔥 INICIANDO BATERIA DE TESTES DE ESTRESSE & PERFORMANCE NA VPS ALWAYS FREE");
console.log(`📍 Alvo: ${VPS_IP} (Ubuntu 24.04 Minimal x86_64 / Low-Memory Tuning)`);
console.log(`🌐 Túnel: ${TUNNEL_URL}`);
console.log("================================================================================\n");

function ssh(cmd) {
  return execSync(`ssh -o ConnectTimeout=8 -i ${SSH_KEY} ubuntu@${VPS_IP} "${cmd}"`, {
    encoding: "utf8",
  }).trim();
}

function formatarMs(ms) {
  return `${ms.toFixed(2)} ms`;
}

// -----------------------------------------------------------------------------
// FASE 0: Diagnóstico Pré-Teste de Memória e CPU
// -----------------------------------------------------------------------------
console.log("📊 [Fase 0] Capturando métricas de repouso da VPS antes do estresse...");
const rawFree0 = ssh("free -m");
const matchMem0 = rawFree0.match(/Mem:\s+\d+\s+(\d+)\s+\d+\s+\d+\s+\d+\s+(\d+)/);
const matchSwap0 = rawFree0.match(/Swap:\s+\d+\s+(\d+)/);
const ramUsada0 = matchMem0 ? Number(matchMem0[1]) : 0;
const ramLivre0 = matchMem0 ? Number(matchMem0[2]) : 0;
const swapUsado0 = matchSwap0 ? Number(matchSwap0[1]) : 0;
const load0 = ssh("cat /proc/loadavg").split(" ").slice(0, 3).join(" ");

console.log(`   - RAM em Uso: ${ramUsada0} MB | RAM Disponível: ${ramLivre0} MB`);
console.log(`   - Swap em Uso: ${swapUsado0} MB`);
console.log(`   - Load Average: ${load0}\n`);

// -----------------------------------------------------------------------------
// FASE 1: Teste de Carga Externa via Túnel Cloudflare (100 Requisições)
// -----------------------------------------------------------------------------
console.log("🚀 [Fase 1] Executando Rajada de 100 Requisições Concorrentes Externas via Cloudflare...");
const lotes = [
  { nome: "Rajada Leve", total: 20, concorrencia: 5 },
  { nome: "Rajada Média", total: 40, concorrencia: 10 },
  { nome: "Rajada Pesada", total: 40, concorrencia: 20 },
];

let totalReqs = 0;
let totalSucesso = 0;
const tempos = [];

for (const lote of lotes) {
  process.stdout.write(`   ▶ ${lote.nome} (${lote.total} reqs, concorrência ${lote.concorrencia}): `);
  const inicioLote = Date.now();
  
  for (let i = 0; i < lote.total; i += lote.concorrencia) {
    const chunk = Math.min(lote.concorrencia, lote.total - i);
    const chunkPromises = Array.from({ length: chunk }, async () => {
      const t0 = performance.now();
      try {
        const res = await fetch(`${TUNNEL_URL}/instance/fetchInstances`, {
          headers: { apikey: API_KEY },
        });
        const t1 = performance.now();
        tempos.push(t1 - t0);
        totalReqs++;
        if (res.ok) totalSucesso++;
      } catch {
        totalReqs++;
      }
    });
    await Promise.all(chunkPromises);
  }
  const duracaoLote = Date.now() - inicioLote;
  console.log(`Concluído em ${(duracaoLote / 1000).toFixed(2)}s (${(lote.total / (duracaoLote / 1000)).toFixed(1)} req/s)`);
}

tempos.sort((a, b) => a - b);
const p50 = tempos[Math.floor(tempos.length * 0.5)];
const p90 = tempos[Math.floor(tempos.length * 0.9)];
const p99 = tempos[Math.floor(tempos.length * 0.99)];
const media = tempos.reduce((a, b) => a + b, 0) / tempos.length;

console.log("\n📈 Resultados da Carga Externa (Internet ➔ Cloudflare ➔ VPS):");
console.log(`   - Sucesso: ${totalSucesso}/${totalReqs} (${((totalSucesso / totalReqs) * 100).toFixed(1)}%)`);
console.log(`   - Média de Latência: ${formatarMs(media)}`);
console.log(`   - p50 (Mediana):     ${formatarMs(p50)}`);
console.log(`   - p90:               ${formatarMs(p90)}`);
console.log(`   - p99:               ${formatarMs(p99)}`);
console.log(`   - Min / Max:         ${formatarMs(tempos[0])} / ${formatarMs(tempos[tempos.length - 1])}\n`);

// -----------------------------------------------------------------------------
// FASE 2: Teste de Carga Interna Máxima na VPS (200 Requisições Locais no Node.js)
// -----------------------------------------------------------------------------
console.log("⚡ [Fase 2] Executando Estresse Interno Máximo na VPS (200 Reqs Diretas no Node.js)...");
const pyScript = `import urllib.request
import time
import concurrent.futures

url = "http://127.0.0.1:8080/instance/fetchInstances"
headers = {"apikey": "${API_KEY}"}

def make_req(i):
    t0 = time.time()
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            code = response.getcode()
            t1 = time.time()
            return (code == 200, (t1 - t0) * 1000)
    except Exception as e:
        return (False, 0)

with concurrent.futures.ThreadPoolExecutor(max_workers=20) as executor:
    t_start = time.time()
    results = list(executor.map(make_req, range(200)))
    total_time = time.time() - t_start

success = [r for r in results if r[0]]
latencies = sorted([r[1] for r in success])
p50 = latencies[int(len(latencies)*0.50)]
p95 = latencies[int(len(latencies)*0.95)]
avg = sum(latencies) / len(latencies)
rps = len(results) / total_time

print(f"{len(success)}/{len(results)}|{avg:.1f}|{p50:.1f}|{p95:.1f}|{rps:.1f}|{total_time:.2f}")
`;

const resFase2 = execSync(`ssh -o ConnectTimeout=8 -i ${SSH_KEY} ubuntu@${VPS_IP} "python3"`, {
  input: pyScript,
  encoding: "utf8",
}).trim();
const [sucesso2, media2, p50_2, p95_2, rps2, tempoTotal2] = resFase2.split("|");

console.log(`   - Sucesso: ${sucesso2} requisições concluídas em ${tempoTotal2}s`);
console.log(`   - Throughput Puro do Node.js: ${rps2} requisições/segundo`);
console.log(`   - Latência Média Interna: ${media2} ms (p50: ${p50_2} ms | p95: ${p95_2} ms)\n`);

// -----------------------------------------------------------------------------
// FASE 3: Teste de Carga no PostgreSQL (Com 43.000 mensagens reais)
// -----------------------------------------------------------------------------
console.log("🗄️ [Fase 3] Teste de Carga no PostgreSQL com 43.000 Mensagens...");
const sqlQueries = `\\timing on
SELECT count(*) FROM "Message";
SELECT "instanceId", count(*) FROM "Message" GROUP BY "instanceId";
SELECT id, "pushName", "messageType" FROM "Message" ORDER BY "messageTimestamp" DESC LIMIT 50;
`;
const resFase3 = execSync(`ssh -o ConnectTimeout=8 -i ${SSH_KEY} ubuntu@${VPS_IP} "docker exec -i evolution_postgres psql -U postgres -d evolution"`, {
  input: sqlQueries,
  encoding: "utf8",
}).trim();
console.log("   - Resultados das consultas PostgreSQL no dataset real de 43k registros:");
const linhasTiming = resFase3.split("\n").filter((l) => l.includes("Time:"));
linhasTiming.forEach((l, i) => console.log(`     Consulta ${i + 1}: ${l.trim()}`));
console.log("");

// -----------------------------------------------------------------------------
// FASE 4: Auditoria de Saúde da VPS Pós-Estresse
// -----------------------------------------------------------------------------
console.log("🩺 [Fase 4] Auditoria de Estabilidade da VPS Pós-Estresse...");
const statsDocker = ssh("sudo docker stats --no-stream --format 'table {{.Name}}\\t{{.CPUPerc}}\\t{{.MemUsage}}\\t{{.MemPerc}}'");
console.log(statsDocker);

const rawFreeF = ssh("free -m");
const matchMemF = rawFreeF.match(/Mem:\s+\d+\s+(\d+)\s+\d+\s+\d+\s+\d+\s+(\d+)/);
const matchSwapF = rawFreeF.match(/Swap:\s+\d+\s+(\d+)/);
const ramUsadaF = matchMemF ? Number(matchMemF[1]) : 0;
const ramLivreF = matchMemF ? Number(matchMemF[2]) : 0;
const swapUsadoF = matchSwapF ? Number(matchSwapF[1]) : 0;
const loadFinal = ssh("cat /proc/loadavg").split(" ").slice(0, 3).join(" ");
const oomCheck = ssh("sudo dmesg | grep -i -E 'oom[-_]killer|out of memory' || echo 'ZERO_OOM_DETECTED'");

let statusInstancia = "desconhecido";
try {
  const respInst = await fetch(`${TUNNEL_URL}/instance/fetchInstances`, { headers: { apikey: API_KEY } });
  const dados = await respInst.json();
  const instAtiva = dados.find((d) => d.ownerJid && d.ownerJid.includes("557996630993"));
  statusInstancia = instAtiva ? instAtiva.connectionStatus : "nao_encontrada";
} catch {
  statusInstancia = "erro_rede";
}

console.log(`\n   - Memória RAM Final: ${ramUsadaF} MB usados | ${ramLivreF} MB disponíveis`);
console.log(`   - Swap Utilizado: ${swapUsadoF} MB (de 4.096 MB disponíveis)`);
console.log(`   - Load Average da CPU: ${loadFinal}`);
console.log(`   - Registro do Kernel OOM Killer: ${oomCheck}`);
console.log(`   - Status da Conexão WhatsApp: ${statusInstancia}`);

console.log("\n================================================================================");
if (oomCheck === "ZERO_OOM_DETECTED" && statusInstancia.includes("open")) {
  console.log("🏆 VEREDITO: APROVADA COM LOUVOR! A VPS 1GB SEGUROU A BRONCA PERFEITAMENTE.");
} else {
  console.log("⚠️ ATENÇÃO: Verifique os alertas acima.");
}
console.log("================================================================================");
