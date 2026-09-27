/**
 * BENCHMARK DE TESTE DE FOGO — DESEMPENHO E CARGA
 * Medição de Throughput (ops/sec), Percentis de Latência (p50, p95, p99)
 * e Consumo de Memória Heap nas funções centrais do AgendaJÁ.
 */

import { performance } from "node:perf_hooks";
import {
  dataHoraLocalParaUtc,
} from "../../src/modulos/agenda/calendario";
import {
  intervalosSeSobrepoem,
  respeitaAntecedenciaMinima,
  dataEstaNaJanelaAgendamento,
  calcularPermissoesReserva,
  mascararEmail,
  mascararTelefoneWhatsapp,
} from "../../src/modulos/agenda/regras";
import {
  gerarHashOrigem,
  calcularInicioJanela,
} from "../../src/compartilhado/limite-publico";
import { normalizarTelefoneParaE164 } from "../../src/compartilhado/telefone";
import { criarReservaSchema } from "../../src/modulos/agenda/esquemas";
import { salvarPerfilProfissionalSchema } from "../../src/modulos/perfis/esquemas";

type MetricasBenchmark = {
  nome: string;
  iteracoes: number;
  duracaoTotalMs: number;
  opsPorSegundo: number;
  mediaMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
};

function calcularPercentil(amostras: number[], percentil: number): number {
  const indice = Math.floor((percentil / 100) * (amostras.length - 1));
  return amostras[indice] ?? 0;
}

function executarBenchmark(
  nome: string,
  iteracoes: number,
  fn: (i: number) => void,
): MetricasBenchmark {
  // Aquecimento JIT (Warmup)
  const warmup = Math.min(Math.floor(iteracoes * 0.1), 500);
  for (let i = 0; i < warmup; i++) {
    fn(i);
  }

  const latencias: number[] = new Array(iteracoes);
  const inicioTotal = performance.now();

  for (let i = 0; i < iteracoes; i++) {
    const t0 = performance.now();
    fn(i);
    const t1 = performance.now();
    latencias[i] = t1 - t0;
  }

  const fimTotal = performance.now();
  const duracaoTotalMs = fimTotal - inicioTotal;

  // Ordena amostras para extração de percentis
  latencias.sort((a, b) => a - b);

  const soma = latencias.reduce((acc, v) => acc + v, 0);
  const mediaMs = soma / iteracoes;
  const opsPorSegundo = Math.round((iteracoes / duracaoTotalMs) * 1000);

  return {
    nome,
    iteracoes,
    duracaoTotalMs: Number(duracaoTotalMs.toFixed(2)),
    opsPorSegundo,
    mediaMs: Number(mediaMs.toFixed(4)),
    p50Ms: Number(calcularPercentil(latencias, 50).toFixed(4)),
    p95Ms: Number(calcularPercentil(latencias, 95).toFixed(4)),
    p99Ms: Number(calcularPercentil(latencias, 99).toFixed(4)),
    maxMs: Number(latencias[latencias.length - 1]?.toFixed(4) ?? 0),
  };
}

async function main() {
  console.log("===============================================================");
  console.log("🔥 BENCHMARK DE TESTE DE FOGO — AGENDA JÁ (PERFORMANCE & CARGA)");
  console.log("===============================================================");

  const memoriaInicial = process.memoryUsage();
  console.log(`Memória Inicial Heap: ${(memoriaInicial.heapUsed / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Node Version: ${process.version}`);
  console.log("---------------------------------------------------------------\n");

  const resultados: MetricasBenchmark[] = [];

  // 1. Calendário e Fusos Horários
  resultados.push(
    executarBenchmark(
      "Conversão Fuso Horário Local -> UTC (dataHoraLocalParaUtc)",
      5000,
      (i) => {
        const hora = String(i % 24).padStart(2, "0");
        const minuto = String(i % 60).padStart(2, "0");
        dataHoraLocalParaUtc(`2026-10-10T${hora}:${minuto}`, "America/Sao_Paulo");
      },
    ),
  );

  // 2. Detecção de Sobreposição e Janela de Agendamento
  resultados.push(
    executarBenchmark(
      "Verificação de Sobreposição de Intervalos e Antecedência",
      10000,
      (i) => {
        intervalosSeSobrepoem(
          { inicioMinutos: 600, fimMinutos: 660 },
          { inicioMinutos: 630 + (i % 60), fimMinutos: 690 },
        );
        respeitaAntecedenciaMinima(
          new Date(1773144000000),
          new Date(1773144000000 + 7200000),
          60,
        );
        dataEstaNaJanelaAgendamento("2026-10-10", "2026-10-25", 30);
      },
    ),
  );

  // 3. Máquina de Estados e Permissões
  resultados.push(
    executarBenchmark(
      "Máquina de Estados de Reserva e Cálculo de Permissões",
      10000,
      (i) => {
        const estados = [
          "AGUARDANDO_PAGAMENTO",
          "AGUARDANDO_CONFIRMACAO",
          "CONFIRMADA",
          "ALTERACAO_SOLICITADA",
          "CONCLUIDA",
        ] as const;
        const audiencias = ["CLIENTE", "PROFISSIONAL"] as const;
        calcularPermissoesReserva(
          estados[i % estados.length]!,
          audiencias[i % audiencias.length]!,
        );
      },
    ),
  );

  // 4. Rate Limiting Criptográfico (HMAC SHA-256 + Janela)
  const SEGREDO_HMAC = "0123456789abcdef0123456789abcdef0123456789abcdef";
  resultados.push(
    executarBenchmark(
      "Rate Limiter Hashing (HMAC-SHA256 + Cálculo de Janela)",
      10000,
      (i) => {
        gerarHashOrigem(`203.0.113.${i % 255}`, SEGREDO_HMAC);
        calcularInicioJanela(new Date(1773144000000 + i * 1000), 15);
      },
    ),
  );

  // 5. Normalização de Telefone e Mascaramento de Dados Sensíveis
  resultados.push(
    executarBenchmark(
      "Normalização E.164 e Mascaramento LGPD (Telefone + Email)",
      10000,
      (i) => {
        normalizarTelefoneParaE164(`+55 (11) 98765-${String(i % 10000).padStart(4, "0")}`);
        mascararEmail(`usuario_${i}@provedor.com.br`);
        mascararTelefoneWhatsapp("+5511987654321");
      },
    ),
  );

  // 6. Parseamento e Validação Estrita com Zod (criarReservaSchema)
  resultados.push(
    executarBenchmark(
      "Validação Estrita Zod — Criar Reserva (criarReservaSchema)",
      5000,
      (i) => {
        criarReservaSchema.safeParse({
          perfilProfissionalId: "cm1234567890abcdef123456",
          servicoIds: ["cm9876543210fedcba654321"],
          inicio: new Date(1773144000000 + (i % 100) * 1800000).toISOString(),
          clienteNome: "Cliente Teste Performance",
          clienteEmail: `cliente${i % 500}@exemplo.com`,
          clienteTelefoneWhatsapp: "+5511987654321",
          observacoes: "Teste de carga de validação de dados.",
        });
      },
    ),
  );

  // 7. Parseamento e Validação Estrita com Zod (salvarPerfilProfissionalSchema)
  resultados.push(
    executarBenchmark(
      "Validação Estrita Zod — Perfil Profissional (salvarPerfilSchema)",
      5000,
      (i) => {
        salvarPerfilProfissionalSchema.safeParse({
          slug: `salao-maria-silva-${i % 1000}`,
          nomePublico: "Salão Maria Silva",
          categoria: "SALAO_BELEZA",
          biografia: "Cortes e cuidados com os cabelos.",
          telefoneWhatsapp: "+5511987654321",
          instagram: "@salaomaria",
          enderecoCompleto: "Av. Paulista, 1000",
          instrucoesCobrancaExterna: "PIX para chave email",
          cidade: "São Paulo",
          estado: "SP",
          fusoHorario: "America/Sao_Paulo",
          antecedenciaMinimaMinutos: 60,
          janelaAgendamentoDias: 30,
        });
      },
    ),
  );

  console.log(
    "| Módulo / Função Testada | Iter | Ops/seg | Méd (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Máx (ms) |",
  );
  console.log(
    "|-------------------------|------|---------|----------|----------|----------|----------|----------|",
  );
  for (const r of resultados) {
    console.log(
      `| ${r.nome.padEnd(23)} | ${String(r.iteracoes).padStart(4)} | ${String(r.opsPorSegundo).padStart(7)} | ${r.mediaMs.toFixed(3).padStart(8)} | ${r.p50Ms.toFixed(3).padStart(8)} | ${r.p95Ms.toFixed(3).padStart(8)} | ${r.p99Ms.toFixed(3).padStart(8)} | ${r.maxMs.toFixed(3).padStart(8)} |`,
    );
  }

  const memoriaFinal = process.memoryUsage();
  console.log("\n---------------------------------------------------------------");
  console.log(`Memória Final Heap: ${(memoriaFinal.heapUsed / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Delta Heap: ${((memoriaFinal.heapUsed - memoriaInicial.heapUsed) / 1024 / 1024).toFixed(2)} MB`);
  console.log(`RSS: ${(memoriaFinal.rss / 1024 / 1024).toFixed(2)} MB`);
  console.log("===============================================================");
}

main().catch(console.error);
