import { createInterface } from "node:readline";
import { classificarEscolha, pontuarEscala, validarProposicao, classificarEsforcoRaciocinio, classificarModeloEEsforco, } from "./adapter.js";
const FERRAMENTAS = [
    {
        name: "classificar_intencao",
        description: "Classifica um texto, solicitação ou código entre opções estritas usando Codex. Retorna a escolha e confiança estimada.",
        inputSchema: {
            type: "object",
            properties: {
                contexto: {
                    type: "string",
                    description: "O texto, código ou mensagem a ser classificada.",
                },
                opcoes: {
                    type: "array",
                    items: { type: "string" },
                    description: "Lista de categorias permitidas para a escolha (ex: ['BUG', 'FEATURE', 'REFACTOR']).",
                },
                criterio: {
                    type: "string",
                    description: "Critério orientador opcional para a escolha.",
                },
            },
            required: ["contexto", "opcoes"],
        },
    },
    {
        name: "pontuar_complexidade",
        description: "Avalia uma tarefa ou código numa escala numérica restrita usando Codex. Útil para estimar complexidade, risco ou prioridade.",
        inputSchema: {
            type: "object",
            properties: {
                contexto: {
                    type: "string",
                    description: "O texto ou descrição da tarefa a ser avaliada.",
                },
                criterio: {
                    type: "string",
                    description: "Critério de avaliação (ex: 'Complexidade de implementação de 1 a 5').",
                },
                min: {
                    type: "integer",
                    description: "Nota mínima da escala (padrão: 1).",
                    default: 1,
                },
                max: {
                    type: "integer",
                    description: "Nota máxima da escala (padrão: 5).",
                    default: 5,
                },
            },
            required: ["contexto", "criterio"],
        },
    },
    {
        name: "validar_condicao",
        description: "Avalia uma afirmação pelo contexto usando Codex, retornando resultado booleano e probabilidade estimada.",
        inputSchema: {
            type: "object",
            properties: {
                contexto: {
                    type: "string",
                    description: "O contexto ou trecho de código sob análise.",
                },
                afirmacao: {
                    type: "string",
                    description: "A afirmação específica a ser validada (ex: 'Esta alteração causa breaking changes?').",
                },
            },
            required: ["contexto", "afirmacao"],
        },
    },
    {
        name: "classificar_esforco_raciocinio",
        description: "Classificador automatizado de Reasoning Effort do Codex. Retorna modelo, effort e mode (normal por padrão; fast somente por comando MODO FAST). Use sessionId para manter o modo nesta conversa até MODO NORMAL.",
        inputSchema: {
            type: "object",
            properties: {
                prompt: {
                    type: "string",
                    description: "O prompt do usuário ou descrição da tarefa a ser classificada.",
                },
                contextoAdicional: {
                    type: "string",
                    description: "Contexto adicional opcional (ex: arquivos afetados, stack ou restrições).",
                },
            },
            required: ["prompt"],
        },
    },
    {
        name: "classify_reasoning_effort",
        description: "Automated Codex classifier. Returns model, effort and mode (normal by default; fast only after an explicit MODO FAST command). Use sessionId to retain the conversation mode until MODO NORMAL.",
        inputSchema: {
            type: "object",
            properties: {
                prompt: {
                    type: "string",
                    description: "The user prompt or task description to classify.",
                },
                contextoAdicional: {
                    type: "string",
                    description: "Optional additional context (affected files, repo rules, constraints).",
                },
            },
            required: ["prompt"],
        },
    },
    {
        name: "classificar_modelo_e_esforco",
        description: "Classificador Codex de modelo (gpt-6-luna, gpt-6.1-sol, gpt-6-astra), effort e mode. Astra é restrito a complexidade extrema. Modo normal por padrão; somente MODO FAST explícito ativa fast. Use sessionId para persistir até MODO NORMAL na mesma conversa.",
        inputSchema: {
            type: "object",
            properties: {
                prompt: {
                    type: "string",
                    description: "O prompt do usuário ou descrição da tarefa a ser classificada.",
                },
                contextoAdicional: {
                    type: "string",
                    description: "Contexto adicional opcional (ex: arquivos afetados, stack ou restrições).",
                },
            },
            required: ["prompt"],
        },
    },
    {
        name: "classify_model_and_effort",
        description: "Codex classifier for model ('gpt-6-luna', 'gpt-6.1-sol', 'gpt-6-astra'), effort and mode. Astra is restricted to extreme complexity. Normal by default; fast requires an explicit MODO FAST command. Use sessionId to persist until MODO NORMAL in the same conversation.",
        inputSchema: {
            type: "object",
            properties: {
                prompt: {
                    type: "string",
                    description: "The user prompt or task description to classify.",
                },
                contextoAdicional: {
                    type: "string",
                    description: "Optional additional context (affected files, repo rules, constraints).",
                },
            },
            required: ["prompt"],
        },
    },
];
for (const tool of FERRAMENTAS) {
    if ("prompt" in tool.inputSchema.properties) {
        tool.description += " Shared economic router: model, effort and strategy are audited by GPT-6.1 Sol/low. The installed sol-luna profile uses Sol coordination and bounded Luna/max workers in normal mode; trivial work stays direct and fast requires explicit user consent; initial user overrides take priority. The configured clients apply the same decision automatically.";
        Object.assign(tool.inputSchema.properties, {
            sessionId: { type: "string", maxLength: 256,
                description: "ID estável desta conversa. Mantém o modo entre chamadas e isola conversas; sem ID, cada chamada começa em normal." },
        });
    }
}
function responder(res) {
    process.stdout.write(JSON.stringify(res) + "\n");
}
export function iniciarServidorMCP() {
    const rl = createInterface({
        input: process.stdin,
        output: process.stdout,
        terminal: false,
    });
    rl.on("line", async (linha) => {
        const texto = linha.trim();
        if (!texto)
            return;
        let req;
        try {
            req = JSON.parse(texto);
        }
        catch {
            responder({
                jsonrpc: "2.0",
                id: null,
                error: { code: -32700, message: "Parse error" },
            });
            return;
        }
        // Inicialização do protocolo MCP
        if (req.method === "initialize") {
            responder({
                jsonrpc: "2.0",
                id: req.id,
                result: {
                    protocolVersion: "2024-11-05",
                    capabilities: {
                        tools: {},
                    },
                    serverInfo: {
                        name: "codex-decision-classifier",
                        version: "1.6.0",
                    },
                },
            });
            return;
        }
        if (req.method === "notifications/initialized") {
            // Notificação de handshake concluído
            return;
        }
        // Listagem de ferramentas
        if (req.method === "tools/list") {
            responder({
                jsonrpc: "2.0",
                id: req.id,
                result: {
                    tools: FERRAMENTAS,
                },
            });
            return;
        }
        // Chamada de ferramentas (tools/call)
        if (req.method === "tools/call") {
            const { name, arguments: args } = (req.params ?? {});
            try {
                if (name === "classificar_intencao") {
                    const resultado = await classificarEscolha({
                        contexto: String(args?.contexto ?? ""),
                        opcoes: args?.opcoes ?? [],
                        criterio: args?.criterio ? String(args.criterio) : undefined,
                    });
                    responder({
                        jsonrpc: "2.0",
                        id: req.id,
                        result: {
                            content: [{ type: "text", text: JSON.stringify(resultado, null, 2) }],
                        },
                    });
                    return;
                }
                if (name === "pontuar_complexidade") {
                    const resultado = await pontuarEscala({
                        contexto: String(args?.contexto ?? ""),
                        criterio: String(args?.criterio ?? ""),
                        min: typeof args?.min === "number" ? args.min : undefined,
                        max: typeof args?.max === "number" ? args.max : undefined,
                    });
                    responder({
                        jsonrpc: "2.0",
                        id: req.id,
                        result: {
                            content: [{ type: "text", text: JSON.stringify(resultado, null, 2) }],
                        },
                    });
                    return;
                }
                if (name === "validar_condicao") {
                    const resultado = await validarProposicao({
                        contexto: String(args?.contexto ?? ""),
                        afirmacao: String(args?.afirmacao ?? ""),
                    });
                    responder({
                        jsonrpc: "2.0",
                        id: req.id,
                        result: {
                            content: [{ type: "text", text: JSON.stringify(resultado, null, 2) }],
                        },
                    });
                    return;
                }
                if (name === "classificar_esforco_raciocinio" || name === "classify_reasoning_effort") {
                    const resultado = await classificarEsforcoRaciocinio({
                        prompt: String(args?.prompt ?? ""),
                        contextoAdicional: args?.contextoAdicional ? String(args.contextoAdicional) : undefined,
                        sessionId: args?.sessionId,
                    });
                    responder({
                        jsonrpc: "2.0",
                        id: req.id,
                        result: {
                            content: [{ type: "text", text: JSON.stringify(resultado, null, 2) }],
                        },
                    });
                    return;
                }
                if (name === "classificar_modelo_e_esforco" || name === "classify_model_and_effort") {
                    const resultado = await classificarModeloEEsforco({
                        prompt: String(args?.prompt ?? ""),
                        contextoAdicional: args?.contextoAdicional ? String(args.contextoAdicional) : undefined,
                        sessionId: args?.sessionId,
                    });
                    responder({
                        jsonrpc: "2.0",
                        id: req.id,
                        result: {
                            content: [{ type: "text", text: JSON.stringify(resultado, null, 2) }],
                        },
                    });
                    return;
                }
                responder({
                    jsonrpc: "2.0",
                    id: req.id,
                    error: { code: -32601, message: `Ferramenta '${name}' não encontrada` },
                });
            }
            catch (err) {
                responder({
                    jsonrpc: "2.0",
                    id: req.id,
                    result: {
                        isError: true,
                        content: [
                            {
                                type: "text",
                                text: `Erro ao executar ${name}: ${err instanceof Error ? err.message : String(err)}`,
                            },
                        ],
                    },
                });
            }
            return;
        }
        // Ping
        if (req.method === "ping") {
            responder({ jsonrpc: "2.0", id: req.id, result: {} });
            return;
        }
        // Método não reconhecido
        responder({
            jsonrpc: "2.0",
            id: req.id,
            error: { code: -32601, message: `Método '${req.method}' desconhecido` },
        });
    });
}
