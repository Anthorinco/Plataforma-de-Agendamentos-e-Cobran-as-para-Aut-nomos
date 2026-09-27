> Documento histórico movido em 27/09/2026. Descreve planos e avaliações da época; não comprova o estado atual do código, testes ou produção. Consulte [a documentação de manutenção](../README.md).

# AgendaJá — Status do Backlog da IA: 100% IMPLEMENTADO & VALIDADO ✅

> **Status Atual:** **TODOS OS 12 ITENS PLANEJADOS FORAM IMPLEMENTADOS E VALIDADOS COM SUCESSO.**
>
> **Resultado da Suíte de Qualidade:**
> - `npm run lint`: 0 erros, 0 avisos.
> - `npm run typecheck`: 0 erros de tipagem TypeScript.
> - `npm test`: **43/43 arquivos de teste aprovados (246/246 testes passando)**.
> - `npm run build`: Compilação Next.js 16 em produção concluída com sucesso com todas as novas rotas ativas.
> - **VPS Oracle:** Watchdog e serviços SystemD ativos.

---

## 🧭 Quadro Consolidado de Implementação (12 / 12 Concluídos)

```
┌────────────────────────────────────────────────────────────────────────┐
│ P0: CRÍTICO (Notificações em Tempo Real)                              │
│ 1. [CONCLUÍDO ✅] Notificação Instantânea de Novo Agendamento (Prof.)   │
│ 2. [CONCLUÍDO ✅] Notificação Instantânea de Decisão (Cliente)         │
│ 3. [CONCLUÍDO ✅] Lembrete de Curto Prazo (2 horas antes) no Cron      │
├────────────────────────────────────────────────────────────────────────┤
│ P1: ALTA PRIORIDADE (Experiência, Ativação e Retenção do Usuário)      │
│ 4. [CONCLUÍDO ✅] PWA Completo ("Instalar no Celular" para o Autônomo) │
│ 5. [CONCLUÍDO ✅] Checklist de Onboarding Visual no Painel (/painel)   │
│ 6. [CONCLUÍDO ✅] Meta Tags OpenGraph Dinâmicas para Bio/WhatsApp      │
├────────────────────────────────────────────────────────────────────────┤
│ P2: MÉDIA PRIORIDADE (Gestão, Relatórios e Diferenciação)              │
│ 7. [CONCLUÍDO ✅] Módulo de Clientes (Mini CRM: histórico e anotações) │
│ 8. [CONCLUÍDO ✅] Relatório Financeiro e Métricas Mensais no Painel    │
│ 9. [CONCLUÍDO ✅] Exportador de Dados para CSV/Excel (MEI)             │
│ 10. [CONCLUÍDO ✅] Seletor de Tema/Cores da Marca no Perfil Público    │
├────────────────────────────────────────────────────────────────────────┤
│ P3: RESILIÊNCIA & TESTES (Blindagem Contínua)                          │
│ 11. [CONCLUÍDO ✅] Script de Watchdog na VPS (Auto-Cura Evolution API) │
│ 12. [CONCLUÍDO ✅] Cobertura de Testes Automatizados (246 Testes)      │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🔴 Nível P0: Crítico (Notificações em Tempo Real) — 100% Concluído

### 1. Notificação Instantânea de Novo Agendamento para o Profissional — ✅ CONCLUÍDO
* **Implementação:**
  * Integrado no método `cicloReserva.criar` em `src/modulos/agenda/ciclo-reserva.ts`.
  * Cria entrega imediata de notificação com template estruturado em `src/modulos/notificacoes/mensagens-reserva.ts`.
  * Avisa o profissional via WhatsApp (e e-mail de fallback) com nome do cliente, serviço, data/hora e link direto para aprovar no painel.

### 2. Notificação Instantânea de Decisão para o Cliente — ✅ CONCLUÍDO
* **Implementação:**
  * Integrado no método `cicloReserva.decidir` em `src/modulos/agenda/ciclo-reserva.ts`.
  * Se o profissional aprova, dispara mensagem WhatsApp imediata confirmando horário, local e link da reserva (`/reserva/[token]`).
  * Se o profissional recusa, avisa imediatamente com o motivo e botão para reagendamento.

### 3. Lembrete de Curto Prazo (2 horas antes) no Cron Job — ✅ CONCLUÍDO
* **Implementação:**
  * Adicionado `LEMBRETE_2_HORAS` ao enum `TipoNotificacao` no `prisma/schema.prisma` com migration gerada.
  * O processador em `src/modulos/notificacoes/processar-lembretes.ts` agenda e despacha lembretes tanto com 24h quanto com 2h de antecedência.
  * Cálculo de janela e tolerância isolado e testado em `src/modulos/notificacoes/horario-lembrete.ts`.

---

## 🟠 Nível P1: Alta Prioridade (Ativação e Retenção) — 100% Concluído

### 4. PWA Completo ("Instalar no Celular" para o Autônomo) — ✅ CONCLUÍDO
* **Implementação:**
  * Configurado `src/app/manifest.ts` gerando `/manifest.webmanifest` com suporte `standalone`, tema dark e background customizado.
  * Ícones oficiais gerados em `public/icones/agendaja-pwa-v1-192.png` e `public/icones/agendaja-pwa-v1-512.png`.
  * Componente `src/componentes/painel/instalar-app.tsx` inserido no painel para facilitar o atalho na tela inicial do celular.

### 5. Checklist de Onboarding Visual no Painel — ✅ CONCLUÍDO
* **Implementação:**
  * Componente `src/modulos/perfis/componentes/checklist-onboarding.tsx` integrado no topo de `/painel`.
  * Avalia dinamicamente: Perfil básico preenchido, Serviços ativos cadastrados, Horários definidos, Conexão do WhatsApp e Cópia do link público.

### 6. Meta Tags OpenGraph Dinâmicas (`/p/[slug]`) — ✅ CONCLUÍDO
* **Implementação:**
  * `generateMetadata` implementado em `src/app/p/[slug]/page.tsx`.
  * Ao compartilhar o link da bio no WhatsApp, Instagram ou redes sociais, o card é exibido com nome, categoria, cidade/estado e foto do profissional.

---

## 🟡 Nível P2: Média Prioridade (Gestão & Diferenciação) — 100% Concluído

### 7. Módulo de Clientes (Mini CRM no Painel `/painel/clientes`) — ✅ CONCLUÍDO
* **Implementação:**
  * Criadas as rotas `/painel/clientes` e `/painel/clientes/[reservaId]`.
  * Ações e consultas em `src/modulos/clientes/` agrupando histórico de atendimentos por cliente, frequência, total gasto e última visita.
  * Componente `src/modulos/clientes/componentes/editar-observacao.tsx` permitindo ao profissional salvar notas internas privadas sobre preferências do cliente.

### 8. Relatório Financeiro e Métricas Mensais — ✅ CONCLUÍDO
* **Implementação:**
  * Server action `obterDesempenhoMensalAction` em `src/modulos/agenda/acoes.ts`.
  * Exibe no `/painel` o total faturado no mês atual, valores a receber de atendimentos confirmados, contagem de agendamentos e ticket médio.

### 9. Exportador de Dados para CSV (MEI / Contabilidade) — ✅ CONCLUÍDO
* **Implementação:**
  * Rota de streaming `/api/painel/agenda.csv` e módulo `src/modulos/agenda/exportacao.ts`.
  * Botão "Exportar CSV" adicionado em `/painel/agenda`, gerando relatório formatado com data, hora, cliente, telefone, serviço, valor e status.

### 10. Seletor de Cores de Destaque no Perfil — ✅ CONCLUÍDO
* **Implementação:**
  * Campo `corDestaque` adicionado ao `PerfilProfissional` no schema Prisma com migration.
  * Seletor de paletas (Dourado, Esmeralda, Vermelho, Azul, Neutro) em `src/modulos/perfis/componentes/formulario-perfil.tsx`.
  * Injeção dinâmica da cor nas propriedades CSS em `src/app/p/[slug]/page.tsx`.

---

## 🟢 Nível P3: Resiliência Técnica na VPS & Testes — 100% Concluído

### 11. Script de Watchdog na VPS (Auto-Cura Evolution API) — ✅ CONCLUÍDO
* **Implementação:**
  * Script `watchdog.sh` instalado na VPS em `/home/ubuntu/watchdog.sh`.
  * Serviço e Timer do SystemD `evolution-watchdog.timer` ativos e testando a porta 8080 a cada 5 minutos.
  * Em caso de falha de resposta HTTP, o serviço reinicia o container Docker automaticamente.

### 12. Cobertura de Testes Automatizados — ✅ CONCLUÍDO
* **Implementação:**
  * Novos arquivos de teste em `testes/unitarios/novas-notificacoes.test.ts` e `testes/unitarios/notificacoes-entregas.test.ts`.
  * Suíte completa rodando com **43 arquivos aprovados** e **246 testes passando**.
