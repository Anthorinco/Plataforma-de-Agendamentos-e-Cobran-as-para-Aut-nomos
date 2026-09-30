import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execFileAsync = promisify(execFile);
export class GeminiFlashDriver {
    nome = "gemini-flash-3.8";
    async executarComSchema(prompt, schema) {
        const schemaStr = JSON.stringify(schema);
        const args = [
            "--print",
            prompt,
            "--model",
            "Gemini 3.8 Flash (Low)",
            "--output-format",
            "json",
            "--json-schema",
            schemaStr,
        ];
        const { stdout } = await execFileAsync("agy", args, {
            maxBuffer: 10 * 1024 * 1024,
            timeout: 30000,
        });
        const parsed = JSON.parse(stdout);
        if (parsed.structured_output) {
            return parsed.structured_output;
        }
        if (parsed.response) {
            // Fallback de extração de JSON da resposta se structured_output estiver ausente
            const correspondencia = parsed.response.match(/\{[\s\S]*\}/);
            if (correspondencia) {
                return JSON.parse(correspondencia[0]);
            }
        }
        throw new Error("O Gemini Flash 3.8 não retornou uma saída estruturada compatível.");
    }
    async choice(input) {
        const prompt = [
            `Analise o contexto a seguir e selecione exatamente UMA opção da lista permitida.`,
            input.criterio ? `Critério: ${input.criterio}` : null,
            `Opções permitidas: [${input.opcoes.map((o) => `"${o}"`).join(", ")}]`,
            `Contexto:\n"""\n${input.contexto}\n"""`,
        ]
            .filter(Boolean)
            .join("\n");
        const schema = {
            type: "object",
            properties: {
                choice: { type: "string", enum: [...input.opcoes] },
                confidence: { type: "number", minimum: 0, maximum: 1 },
            },
            required: ["choice", "confidence"],
        };
        const out = await this.executarComSchema(prompt, schema);
        return {
            choice: out.choice,
            confidence: Math.round(out.confidence * 100) / 100,
            driver: this.nome,
        };
    }
    async score(input) {
        const min = typeof input.min === "number" && Number.isFinite(input.min) ? input.min : 1;
        const max = typeof input.max === "number" && Number.isFinite(input.max) ? input.max : 5;
        const prompt = [
            `Avalie o contexto atribuindo uma pontuação numérica estrita entre ${min} e ${max}.`,
            `Critério: ${input.criterio}`,
            `Contexto:\n"""\n${input.contexto}\n"""`,
        ].join("\n");
        const schema = {
            type: "object",
            properties: {
                score: { type: "integer", minimum: min, maximum: max },
                confidence: { type: "number", minimum: 0, maximum: 1 },
            },
            required: ["score", "confidence"],
        };
        const out = await this.executarComSchema(prompt, schema);
        return {
            score: out.score,
            min,
            max,
            confidence: Math.round(out.confidence * 100) / 100,
            driver: this.nome,
        };
    }
    async noul(input) {
        const prompt = [
            `Avalie se a afirmação a seguir é estritamente VERDADEIRA ou FALSA com base no contexto.`,
            `Afirmação a validar: "${input.afirmacao}"`,
            `Contexto:\n"""\n${input.contexto}\n"""`,
        ].join("\n");
        const schema = {
            type: "object",
            properties: {
                result: { type: "boolean" },
                probability: { type: "number", minimum: 0, maximum: 1 },
            },
            required: ["result", "probability"],
        };
        const out = await this.executarComSchema(prompt, schema);
        return {
            result: out.result,
            probability: Math.round(out.probability * 100) / 100,
            driver: this.nome,
        };
    }
    async classifyModelAndEffort(input) {
        const promptTexto = [
            `Você é o classificador automático de Inteligência Artificial para o OpenAI Codex.`,
            `Sua tarefa é avaliar o prompt do desenvolvedor e selecionar tanto o nível de ESFORÇO DE RACIOCÍNIO (effort) quanto o MODELO ideal (model).`,
            ``,
            `--- NÍVEIS DE REASONING EFFORT ---`,
            `- "low": Esforço mínimo (score: 1). Tarefas triviais, saudações ("olá", "bom dia"), perguntas conceituais simples, ajustes de lint/sintaxe, comandos simples de terminal (com gpt-6-luna).`,
            `- "medium": Esforço padrão textual (score: 2). Documentação, redação de textos auxiliares sem lógica pesada (com gpt-6-luna).`,
            `- "high": Esforço elevado / Piso de engenharia (score: 3). Ajustes pontuais em arquivo único, componentes de UI, testes unitários, funções utilitárias isoladas (com gpt-6.1-sol).`,
            `- "xhigh": Esforço avançado / Padrão de desenvolvimento (score: 4). Novas features completas em múltiplos arquivos, refatorações, APIs, banco de dados, debugging aprofundado, DevOps (com gpt-6.1-sol).`,
            `- "max": Esforço extremo (score: 5). Lógica de altíssima sensibilidade com gpt-6.1-sol (pagamentos, autenticação/sessão, concorrência atômica) ou auditorias completas de segurança/OWASP/pentest com gpt-6-astra.`,
            ``,
            `--- REGRAS DE SELEÇÃO DE MODELO E DIRETIVA DE ECONOMIA ---`,
            `- "gpt-6-luna": Modelo ultrarrápido e econômico. Indicado para tarefas leves, rápidas, saudações, consultas simples, ajustes de sintaxe/lint, scripts simples, perguntas pontuais (geralmente acompanhado de effort: low ou medium).`,
            `- "gpt-6.1-sol": O modelo de trabalho padrão para engenharia de software diária. Por ser mais econômico e potente, utilize rotineiramente reasoning efforts maiores (high como piso para alterações simples e xhigh como padrão para features/debugging/refatorações, e max para lógica crítica). Indicado para todas as tarefas de desenvolvimento e arquitetura.`,
            `- "gpt-6-astra": REGRA ESTRITA: O Astra só deve ser usado se a tarefa for ABSURDAMENTE complexa (ex: auditorias completas de segurança/OWASP em nível de sistema corporativo inteiro, testes de intrusão/pentest massivo, criptografia formal de missão crítica). Se a tarefa não for absurdamente complexa, NUNCA selecione o astra; utilize sempre gpt-6.1-sol ou gpt-6-luna.`,
            ``,
            `Prompt do Desenvolvedor:\n"""\n${input.prompt}\n"""`,
            input.contextoAdicional ? `Contexto Adicional:\n"""\n${input.contextoAdicional}\n"""` : null,
        ]
            .filter(Boolean)
            .join("\n\n");
        const schema = {
            type: "object",
            properties: {
                effort: {
                    type: "string",
                    enum: ["low", "medium", "high", "xhigh", "max"],
                },
                model: {
                    type: "string",
                    enum: ["gpt-6-luna", "gpt-6.1-sol", "gpt-6-astra"],
                },
                score: {
                    type: "integer",
                    minimum: 1,
                    maximum: 5,
                },
                confidence: {
                    type: "number",
                    minimum: 0,
                    maximum: 1,
                },
                rationale: {
                    type: "string",
                },
                suggested_approach: {
                    type: "string",
                },
            },
            required: ["effort", "model", "score", "confidence", "rationale", "suggested_approach"],
        };
        const out = await this.executarComSchema(promptTexto, schema);
        const scoreMap = {
            low: 1,
            medium: 2,
            high: 3,
            xhigh: 4,
            max: 5,
        };
        return {
            effort: out.effort,
            model: out.model,
            score: scoreMap[out.effort] ?? out.score,
            confidence: Math.round(out.confidence * 100) / 100,
            rationale: out.rationale,
            suggested_approach: out.suggested_approach,
            driver: this.nome,
        };
    }
    async classifyReasoningEffort(input) {
        return this.classifyModelAndEffort(input);
    }
}
