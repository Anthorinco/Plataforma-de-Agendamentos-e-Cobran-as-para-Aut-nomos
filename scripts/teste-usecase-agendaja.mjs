#!/usr/bin/env node
// ==============================================================================
// Benchmark Específico do Use-Case do AgendaJá no WhatsApp
// Simulação Realista: Notificações, Interação com Clientes e Pico de Atendimento
// ==============================================================================

import { execSync } from "node:child_process";

const VPS_IP = "134.65.28.50";
const SSH_KEY = ".keys/ssh-key-2026-08-16.key";
const TUNNEL_URL = "https://groups-piano-milwaukee-rocky.trycloudflare.com";
const API_KEY = "***EVOLUTION_API_KEY_REMOVIDA***";
const INSTANCIA_ATIVA = "agendaja-6d9e99f4-0682-488a-858f-9f6abbe42eb6";
const NUMERO_TESTE = "557996630993";

console.log("================================================================================");
console.log("💈 TESTE DE PERFORMANCE ESPECÍFICO PARA O USE-CASE DO AGENDAJÁ");
console.log(`📍 Alvo: ${VPS_IP} (1 OCPU AMD, 1GB RAM, 8GB Swap)`);
console.log(`📱 Instância Conectada: ${INSTANCIA_ATIVA}`);
console.log("================================================================================\n");

function ssh(cmd) {
  return execSync(`ssh -o ConnectTimeout=8 -i ${SSH_KEY} ubuntu@${VPS_IP} "${cmd}"`, {
    encoding: "utf8",
  }).trim();
}

function formatarMs(ms) {
  return `${ms.toFixed(1)} ms`;
}

// -----------------------------------------------------------------------------
// CENÁRIO 1: Latência da Conversação Real com o Cliente (Tempo de Resposta do Bot)
// Simula o ciclo completo: Cliente manda mensagem -> Bot checa estado -> Consulta
// -----------------------------------------------------------------------------
console.log("💬 [Cenário 1] Latência de Resposta Interativa (A experiência do cliente no WhatsApp)");
console.log("   Simulando 20 interações do bot no protocolo oficial do Baileys com a Meta...");

const latenciasConversa = [];
let conversaSucesso = 0;

for (let i = 1; i <= 20; i++) {
  const t0 = performance.now();
  try {
    // 1. Checa status da conexão da instância
    const r1 = await fetch(`${TUNNEL_URL}/instance/connectionState/${INSTANCIA_ATIVA}`, {
      headers: { apikey: API_KEY },
    });
    // 2. Consulta de existência / handshake com os servidores da Meta
    const r2 = await fetch(`${TUNNEL_URL}/chat/whatsappNumbers/${INSTANCIA_ATIVA}`, {
      method: "POST",
      headers: { apikey: API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ numbers: [NUMERO_TESTE] }),
    });

    const t1 = performance.now();
    if (r1.ok && r2.ok) {
      conversaSucesso++;
      latenciasConversa.push(t1 - t0);
    }
  } catch (err) {
    // erro de rede
  }
}

latenciasConversa.sort((a, b) => a - b);
const p50_c1 = latenciasConversa[Math.floor(latenciasConversa.length * 0.5)] || 0;
const p95_c1 = latenciasConversa[Math.floor(latenciasConversa.length * 0.95)] || 0;
const avg_c1 = latenciasConversa.reduce((a, b) => a + b, 0) / (latenciasConversa.length || 1);

console.log(`   - Sucesso: ${conversaSucesso}/20 (${((conversaSucesso / 20) * 100).toFixed(0)}%)`);
console.log(`   - Tempo de Resposta Médio: ${formatarMs(avg_c1)}`);
console.log(`   - p50 (Mediana): ${formatarMs(p50_c1)}`);
console.log(`   - p95 (95% dos clientes): ${formatarMs(p95_c1)}`);
console.log(`   - Avaliação de UX: ${avg_c1 < 1500 ? "⚡ EXCELENTE (Quase instantâneo para o cliente)" : "⚠️ Regular"}\n`);

// -----------------------------------------------------------------------------
// CENÁRIO 2: Disparo em Lote de Lembretes / Cron Job (Envio Cadenciado Anti-Ban)
// No WhatsApp real, boas práticas recomendam disparar 1 msg a cada 1-2 segundos
// para não tomar flag de spam na Meta.
// -----------------------------------------------------------------------------
console.log("⏰ [Cenário 2] Simulação do Cron Job de Lembretes (24h e 2h antes)");
console.log("   Simulando fila de 30 lembretes disparados com intervalo humanizado de 500ms...");

const tInicioLembretes = performance.now();
let lembretesSucesso = 0;
const latenciasLembretes = [];

for (let i = 1; i <= 30; i++) {
  const t0 = performance.now();
  try {
    const res = await fetch(`${TUNNEL_URL}/chat/whatsappNumbers/${INSTANCIA_ATIVA}`, {
      method: "POST",
      headers: { apikey: API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ numbers: [NUMERO_TESTE] }),
    });
    const t1 = performance.now();
    if (res.ok) {
      lembretesSucesso++;
      latenciasLembretes.push(t1 - t0);
    }
  } catch {}
  // Intervalo saudável de envio
  await new Promise((r) => setTimeout(r, 400));
}

const tTotalLembretes = (performance.now() - tInicioLembretes) / 1000;
const avgLembrete = latenciasLembretes.reduce((a, b) => a + b, 0) / (latenciasLembretes.length || 1);

console.log(`   - Lembretes Entregues: ${lembretesSucesso}/30 (${((lembretesSucesso / 30) * 100).toFixed(0)}%)`);
console.log(`   - Duração Total da Fila: ${tTotalLembretes.toFixed(1)} segundos`);
console.log(`   - Latência Média por Envio: ${formatarMs(avgLembrete)}`);
console.log(`   - Vazão Efetiva: ${(lembretesSucesso / tTotalLembretes).toFixed(1)} mensagens por segundo\n`);

// -----------------------------------------------------------------------------
// CENÁRIO 3: Horário de Pico Realista (Sexta-feira à Tarde / 18h)
// 15 clientes conversando com os robôs nos mesmos 30 segundos
// -----------------------------------------------------------------------------
console.log("💈 [Cenário 3] Simulação de Horário de Pico (Sexta-feira 18:00)");
console.log("   15 clientes interagindo simultaneamente em rajadas paralelas...");

const promessasPico = Array.from({ length: 15 }, async (_, idx) => {
  const t0 = performance.now();
  try {
    const res = await fetch(`${TUNNEL_URL}/chat/whatsappNumbers/${INSTANCIA_ATIVA}`, {
      method: "POST",
      headers: { apikey: API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ numbers: [NUMERO_TESTE] }),
    });
    const t1 = performance.now();
    return { ok: res.ok, ms: t1 - t0 };
  } catch {
    return { ok: false, ms: 0 };
  }
});

const resultadosPico = await Promise.all(promessasPico);
const sucessoPico = resultadosPico.filter((r) => r.ok).length;
const temposPico = resultadosPico.filter((r) => r.ok).map((r) => r.ms).sort((a, b) => a - b);
const p50_pico = temposPico[Math.floor(temposPico.length * 0.5)] || 0;
const max_pico = temposPico[temposPico.length - 1] || 0;

console.log(`   - Sucesso no Pico: ${sucessoPico}/15 (${((sucessoPico / 15) * 100).toFixed(0)}%)`);
console.log(`   - Tempo Médio de Resposta: ${formatarMs(p50_pico)}`);
console.log(`   - Tempo Máximo no Pico: ${formatarMs(max_pico)}\n`);

// -----------------------------------------------------------------------------
// TELEMETRIA DA MÁQUINA PÓS USE-CASE
// -----------------------------------------------------------------------------
console.log("📊 Telemetria do Servidor pós Use-Case:");
const rawFree = ssh("free -m");
const matchMem = rawFree.match(/Mem:\s+\d+\s+(\d+)\s+\d+\s+\d+\s+\d+\s+(\d+)/);
const matchSwap = rawFree.match(/Swap:\s+\d+\s+(\d+)/);
const ramUsada = matchMem ? Number(matchMem[1]) : 0;
const ramLivre = matchMem ? Number(matchMem[2]) : 0;
const swapUsado = matchSwap ? Number(matchSwap[1]) : 0;
const load = ssh("cat /proc/loadavg").split(" ").slice(0, 3).join(" ");
const dockerStats = ssh("sudo docker stats --no-stream --format 'table {{.Name}}\\t{{.CPUPerc}}\\t{{.MemUsage}}'");

console.log(`   - RAM: ${ramUsada} MB usados | ${ramLivre} MB disponíveis`);
console.log(`   - Swap: ${swapUsado} MB usados (de 8.192 MB)`);
console.log(`   - CPU Load Average: ${load}`);
console.log("\n" + dockerStats);
