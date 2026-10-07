#!/usr/bin/env node
import { classificarEscolha, pontuarEscala, validarProposicao, classificarModeloEEsforco, } from "./adapter.js";
async function main() {
    const args = process.argv.slice(2);
    let comando = args[0]?.toLowerCase();
    // Se for invocado como 'codex-effort' ou sem subcomando explícito, assumir 'effort'
    const isEffortBinary = process.argv[1]?.endsWith("codex-effort");
    if (isEffortBinary && comando !== "--help" && comando !== "-h") {
        args.unshift("effort");
        comando = "effort";
    }
    if (!comando || comando === "--help" || comando === "-h") {
        console.log(`
Uso do Codex Reasoning Effort & Model Decision Classifier:

1. Classificador de MODELO & REASONING EFFORT:
   codex-classify effort "<prompt da task>" [contexto adicional]
   codex-classify model "<prompt da task>"
   codex-effort "<prompt da task>"
   codex-classify model "MODO FAST: <prompt>" --session <id-da-conversa>
   codex-classify model "MODO NORMAL" --session <id-da-conversa>

2. Primitivo CHOICE (Escolha entre opções):
   codex-classify choice "<contexto>" <opcao1> <opcao2> ...

3. Primitivo SCORE (Pontuação de 1 a 5 ou min/max):
   codex-classify score "<contexto>" "<critério>" [min] [max]

4. Primitivo NOUL (Verdadeiro ou Falso):
   codex-classify noul "<contexto>" "<afirmação a validar>"

Exemplos:
   codex-classify effort "Adicionar integração com Mercado Pago via webhook com validação HMAC"
   codex-classify effort "Mudar cor do botão de salvar para azul"
   codex-classify effort "Auditoria completa de segurança OWASP de todo o repositório"
`);
        process.exit(0);
    }
    try {
        if (comando === "effort" || comando === "model" || comando === "route") {
            const prompt = args[1];
            const remaining = args.slice(2);
            const sessionIndex = remaining.indexOf("--session");
            let sessionId;
            if (sessionIndex >= 0) {
                sessionId = remaining[sessionIndex + 1];
                if (!sessionId || sessionId.startsWith("--"))
                    throw new Error("Forneça um ID após --session.");
                remaining.splice(sessionIndex, 2);
            }
            const contextoAdicional = remaining.join(" ");
            if (!prompt) {
                console.error("Erro: forneça o prompt ou descrição da tarefa para classificar.");
                process.exit(1);
            }
            const res = await classificarModeloEEsforco({
                prompt,
                contextoAdicional: contextoAdicional || undefined,
                sessionId,
            });
            // Se saída for interativa no terminal, exibir resumo visual limpo
            if (process.stdout.isTTY) {
                console.log(`\n🧠 Codex Model & Reasoning Effort Classification:`);
                console.log(`─────────────────────────────────────────────────`);
                console.log(`• Modelo Recomendado: \x1b[1m\x1b[35m${res.model}\x1b[0m`);
                console.log(`• Nível de Esforço:   \x1b[1m\x1b[36m${res.effort.toUpperCase()}\x1b[0m`);
                console.log(`• Modo:              ${res.mode}`);
                console.log(`• Estratégia econômica: ${res.strategy}`);
                console.log(`• Auditor:           ${res.audit ? `${res.audit.model}/${res.audit.effort}` : "controle de modo, sem auditoria"}`);
                console.log(`• Escala de Esforço:  ${res.score}/5`);
                console.log(`• Confiança:          ${(res.confidence * 100).toFixed(0)}%`);
                console.log(`• Prefixo no Chat:    \x1b[32mEffort: [${res.effort}] | Model: [${res.model}] | Mode: [${res.mode}]\x1b[0m`);
                console.log(`• Justificativa:      ${res.rationale}`);
                console.log(`• Abordagem:          ${res.suggested_approach}`);
                console.log(`• Motor Utilizado:    ${res.driver}\n`);
            }
            else {
                console.log(JSON.stringify(res, null, 2));
            }
            return;
        }
        if (comando === "choice") {
            const contexto = args[1];
            const opcoes = args.slice(2);
            if (!contexto || opcoes.length === 0) {
                console.error("Erro: forneça o contexto e pelo menos 1 opção.");
                process.exit(1);
            }
            const res = await classificarEscolha({ contexto, opcoes });
            console.log(JSON.stringify(res, null, 2));
            return;
        }
        if (comando === "score") {
            const contexto = args[1];
            let criterio = "avaliação geral";
            let min = 1;
            let max = 5;
            const rest = args.slice(2);
            for (let i = 0; i < rest.length; i++) {
                if (rest[i] === "--min" && rest[i + 1]) {
                    min = parseInt(rest[++i], 10);
                }
                else if (rest[i] === "--max" && rest[i + 1]) {
                    max = parseInt(rest[++i], 10);
                }
                else if (rest[i] === "--criterio" && rest[i + 1]) {
                    criterio = rest[++i];
                }
                else if (!rest[i].startsWith("--")) {
                    if (criterio === "avaliação geral") {
                        criterio = rest[i];
                    }
                    else if (min === 1 && !isNaN(parseInt(rest[i], 10))) {
                        min = parseInt(rest[i], 10);
                    }
                    else if (max === 5 && !isNaN(parseInt(rest[i], 10))) {
                        max = parseInt(rest[i], 10);
                    }
                }
            }
            if (!contexto) {
                console.error("Erro: forneça o contexto para pontuação.");
                process.exit(1);
            }
            const res = await pontuarEscala({ contexto, criterio, min, max });
            console.log(JSON.stringify(res, null, 2));
            return;
        }
        if (comando === "noul") {
            const contexto = args[1];
            const afirmacao = args[2];
            if (!contexto || !afirmacao) {
                console.error("Erro: forneça o contexto e a afirmação a validar.");
                process.exit(1);
            }
            const res = await validarProposicao({ contexto, afirmacao });
            console.log(JSON.stringify(res, null, 2));
            return;
        }
        console.error(`Comando desconhecido: '${comando}'. Use --help para ver os comandos.`);
        process.exit(1);
    }
    catch (err) {
        console.error("Falha na execução:", err instanceof Error ? err.message : String(err));
        process.exit(1);
    }
}
void main();
