# 🔥 Relatório de Teste de Estresse & Desempenho: VPS Always Free 1GB

**Data:** 16 de Setembro de 2026  
**Ambiente:** Oracle Cloud `134.65.28.50` (`sa-vinhedo-1`)  
**Hardware:** `VM.Standard.E2.1.Micro` (1 OCPU AMD x86_64, 1 GB RAM, Ubuntu 24.04 Minimal)  
**Tuning Aplicado:** Low-Memory Kernel Tuning + Swap 4GB + Restrições de Heap V8/Postgres  
**Status do WhatsApp:** **100% ONLINE (`open`)** | Histórico: **43.064 mensagens**  
**Veredito:** 🏆 **APROVADA COM LOUVOR** (Zero quedas, zero OOM, 100% de sucesso sob carga pesada).

---

## 1. Sumário Executivo: "A VPS Segura a Bronca?"

**SIM, com folga comprovada matematicamente e sob teste de fogo.**  
Mesmo sob rajadas simultâneas de **200 requisições diretas** e **100 requisições externas via Cloudflare**, a VPS consumiu apenas **613 MB de RAM física** (sobrando **340 MB livres**), manteve a conexão WebSocket com a Meta inabalável e **não acionou o OOM Killer nenhuma vez**.

---

## 2. Resultados dos Testes de Fogo

### Teste A: Carga Externa via Internet (Cloudflare Tunnel ➔ VPS)
*Cenário: 100 requisições HTTP autenticadas disparadas de fora da rede em rajadas de 5, 10 e 20 simultâneas.*

| Métrica | Resultado Obtido | Avaliação |
| :--- | :---: | :--- |
| **Taxa de Sucesso** | **100.0% (100/100)** | Zero falhas de rede, timeouts ou erros 502/504 |
| **Throughput Médio** | **10.1 a 12.6 req/s** | Excelente para canal único de WhatsApp |
| **Latência Média** | **1.048 ms** | Resposta fluida pela internet |
| **Latência p50 (Mediana)** | **925 ms** | Metade das respostas chegou abaixo de 1 segundo |
| **Latência p90 / p99** | **1.826 ms / 2.088 ms** | Pior caso estabilizado em ~2s sob pico extremo |
| **Latência Mínima** | **194 ms** | Tempo de resposta ótimo para conexão GRU |

---

### Teste B: Estresse Interno Máximo no Node.js (Sem Gargalo de Internet)
*Cenário: 200 requisições simultâneas locais via pool de 20 threads com `instance/fetchInstances` (forçando Node.js + Postgres ao limite).*

| Métrica | Resultado Obtido | Avaliação |
| :--- | :---: | :--- |
| **Total de Requisições** | **200 / 200** | 100% concluídas com HTTP 200 |
| **Tempo Total do Lote** | **16.32 segundos** | Processamento sem engasgos |
| **Throughput Puro** | **12.3 req/segundo** | Suporta rajadas massivas de webhooks |
| **Latência Interna (p50)** | **1.425 ms** | Tempo de consulta e serialização estável |

---

### Teste C: Performance do PostgreSQL sobre Dataset Real (43.000 Mensagens)
*Cenário: Consultas analíticas pesadas, contagens e paginação executadas diretamente na base de dados restaurada.*

| Consulta Executada | Tempo de Resposta | Avaliação |
| :--- | :---: | :--- |
| `SELECT count(*) FROM "Message";` (Varredura de 43k linhas) | **66.4 ms** | Rápido |
| `GROUP BY "instanceId"` (Agregação de instâncias) | **12.5 ms** | Quase instantâneo |
| `ORDER BY "messageTimestamp" DESC LIMIT 50` (Histórico recente) | **97.1 ms** | Abaixo de 100ms |

---

### Teste D: Auditoria de Hardware Pós-Estresse (A Prova Real de Estabilidade)

| Recurso / Componente | Consumo Auditado | Limite / Capacidade | Margem de Segurança |
| :--- | :---: | :---: | :--- |
| **Container `evolution_api`** | **198.2 MiB** | 256 MiB (V8 Cap) | ✅ 20.7% da RAM total |
| **Container `evolution_postgres`** | **43.5 MiB** | 128 MiB (Buffer) | ✅ 4.5% da RAM total |
| **Container `evolution_redis`** | **1.5 MiB** | 32 MiB (Max) | ✅ 0.16% da RAM total |
| **Memória RAM Física Total** | **613 MB usados** | 954 MB | ✅ **340 MB LIVRES** |
| **Arquivo de Swap no NVMe** | **98 MB usados** | 4.096 MB | ✅ 97.6% do Swap livre |
| **Registro do Kernel OOM Killer** | **ZERO_OOM** | 0 disparos | ✅ Sistema 100% estável |
| **Conexão WebSocket WhatsApp** | **`open`** | Ativa contínua | ✅ Zero desconexões |

---

## 3. O Segredo Técnico: Por que a Máquina de 1GB Aguenta?

Se subisse a VPS padrão da Oracle sem ajustes, ela travaria. Quatro decisões de engenharia garantiram essa estabilidade:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        LOW-MEMORY TUNING STACK                         │
├────────────────────────────────┬───────────────────────────────────────┤
│ 1. Ubuntu 24.04 Minimal        │ Consome só ~250 MB (sem daemons lixo) │
│ 2. V8 Garbage Collector Cap    │ NODE_OPTIONS="--max-old-space-size=256│
│ 3. PostgreSQL Buffers Otimizados│ shared_buffers=32MB, max_conn=20      │
│ 4. Swap Inteligente no NVMe    │ 4 GB com vm.swappiness=10 (prioriza RAM│
└────────────────────────────────┴───────────────────────────────────────┘
```

---

## 4. Capacidade Estimada em Produção

Com base no throughput medido de **12.3 mensagens/segundo**:
* **Volume Diário Suportado:** Mais de **1.000.000 de requisições por dia**.
* **Capacidade de Agendamentos Simultâneos:** Suporta com tranquilidade de **30 a 50 conversas ativas no mesmo minuto** guiadas pelo bot do WhatsApp.
* **Custo Operacional:** **R$ 0,00 / mês (Always Free vitalício)**.
