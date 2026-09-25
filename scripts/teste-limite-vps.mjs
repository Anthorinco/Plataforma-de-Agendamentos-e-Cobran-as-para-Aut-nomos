#!/usr/bin/env node
// ==============================================================================
// Benchmark de Capacidade Extrema e Ponto de Saturação da VPS 1GB (E2.1.Micro)
// Projeto: AgendaJá
// ==============================================================================

import { execSync } from "node:child_process";

const VPS_IP = "134.65.28.50";
const SSH_KEY = ".keys/ssh-key-2026-08-16.key";
const API_KEY = "***EVOLUTION_API_KEY_REMOVIDA***";

console.log("================================================================================");
console.log("💥 TESTE DE CAPACIDADE MÁXIMA & SATURAÇÃO DA VPS ALWAYS FREE (8GB SWAP)");
console.log(`📍 Servidor Alvo: ${VPS_IP} (1 OCPU AMD x86_64, 1GB RAM, 8GB Swap)`);
console.log("================================================================================\n");

function ssh(cmd) {
  return execSync(`ssh -o ConnectTimeout=8 -i ${SSH_KEY} ubuntu@${VPS_IP} "${cmd}"`, {
    encoding: "utf8",
  }).trim();
}

execSync(`scp -o ConnectTimeout=8 -i ${SSH_KEY} scripts/bench_stress.py ubuntu@${VPS_IP}:/tmp/bench_stress.py`);

const degraus = [
  { nome: "Nível 1 - Carga Média", concorrência: 25, total: 100 },
  { nome: "Nível 2 - Carga Alta", concorrência: 50, total: 200 },
  { nome: "Nível 3 - Carga Pesada", concorrência: 100, total: 350 },
  { nome: "Nível 4 - Ponto Extremo", concorrência: 150, total: 500 },
  { nome: "Nível 5 - Ponto de Ruptura", concorrência: 200, total: 600 },
];

const relatorio = [];

for (const degrau of degraus) {
  console.log(`🔥 [Executando ${degrau.nome}] Concorrência: ${degrau.concorrência} workers simultâneos | Total: ${degrau.total} reqs...`);
  
  try {
    const rawOut = ssh(`python3 /tmp/bench_stress.py ${degrau.concorrência} ${degrau.total} ${API_KEY}`);
    const resultado = JSON.parse(rawOut);

    const rawFree = ssh("free -m");
    const matchMem = rawFree.match(/Mem:\s+\d+\s+(\d+)\s+\d+\s+\d+\s+\d+\s+(\d+)/);
    const matchSwap = rawFree.match(/Swap:\s+\d+\s+(\d+)/);
    const ramUsada = matchMem ? Number(matchMem[1]) : 0;
    const ramLivre = matchMem ? Number(matchMem[2]) : 0;
    const swapUsado = matchSwap ? Number(matchSwap[1]) : 0;
    const loadAvg = ssh("cat /proc/loadavg").split(" ").slice(0, 3).join(" ");

    const linha = {
      ...degrau,
      ...resultado,
      ramUsada,
      ramLivre,
      swapUsado,
      loadAvg,
    };
    relatorio.push(linha);

    const taxaSucesso = ((resultado.success_count / resultado.total) * 100).toFixed(1);
    console.log(`   ✅ Concluído em ${resultado.total_time_s}s | Sucesso: ${taxaSucesso}% (${resultado.success_count}/${resultado.total})`);
    console.log(`   ⚡ Throughput: ${resultado.rps} req/s | Latência Mediana (p50): ${resultado.p50_ms} ms | p95: ${resultado.p95_ms} ms`);
    console.log(`   📊 RAM Usada: ${ramUsada}MB (Livre: ${ramLivre}MB) | Swap Usado: ${swapUsado}MB | Load: ${loadAvg}\n`);

    // Critério de parada: se a taxa de falha for > 50% ou latência média > 12s
    if (resultado.fail_count > resultado.success_count || resultado.p50_ms > 12000) {
      console.log(`⚠️ ATINGIU O LIMITE CRÍTICO no ${degrau.nome}! Parando para não congelar o servidor.\n`);
      break;
    }
  } catch (err) {
    console.log(`❌ Erro no degrau: ${err.message}`);
    break;
  }
}

console.log("================================================================================");
console.log("📋 AUDITORIA FINAL DE SAÚDE PÓS-TESTE EXTREMO");
console.log("================================================================================");
const oom = ssh("sudo dmesg | grep -i -E 'oom[-_]killer|out of memory' || echo 'ZERO_OOM_DETECTED'");
const dockerStats = ssh("sudo docker stats --no-stream --format 'table {{.Name}}\\t{{.CPUPerc}}\\t{{.MemUsage}}\\t{{.MemPerc}}'");
console.log(dockerStats);
console.log(`\nOOM Killer: ${oom}`);

const rawFinalFree = ssh("free -m");
console.log(rawFinalFree);
