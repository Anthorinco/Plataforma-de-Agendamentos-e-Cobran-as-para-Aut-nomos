import { CodexDriver } from "./drivers/codex-driver.js";
import { extractOverrides, SCORE_BY_EFFORT, validateInput } from "./policy.js";
let driverCache = null;
export function obterDriver() {
    if (driverCache)
        return driverCache;
    const escolha = (process.env.CLASSIFIER_DRIVER ?? "codex").toLowerCase().trim();
    if (escolha !== "codex")
        throw new Error("Use CLASSIFIER_DRIVER=codex. Gemini e Jev não são mais utilizados.");
    driverCache = new CodexDriver();
    return driverCache;
}
export async function classificarEscolha(input) {
    return obterDriver().choice(input);
}
export async function pontuarEscala(input) {
    return obterDriver().score(input);
}
export async function validarProposicao(input) {
    return obterDriver().noul(input);
}
export async function classificarEsforcoRaciocinio(input) {
    return classificarModeloEEsforco(input);
}
const cache = new Map();
const pending = new Map();
export async function classificarModeloEEsforco(input) {
    if (process.env.CLASSIFIER_ACTIVE === "1")
        throw new Error("Classificação recursiva bloqueada.");
    const validated = validateInput(input);
    const key = JSON.stringify(validated);
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now())
        return { ...hit.result };
    const current = pending.get(key);
    if (current)
        return { ...await current };
    const promise = classify(validated);
    pending.set(key, promise);
    try {
        const result = await promise;
        if (cache.size >= 128)
            cache.delete(cache.keys().next().value);
        cache.set(key, { result, expires: Date.now() + 5 * 60 * 1000 });
        return { ...result };
    }
    finally {
        pending.delete(key);
    }
}
async function classify(input) {
    const overrides = extractOverrides(input.prompt);
    let result;
    if (overrides.model && overrides.effort) {
        result = {
            model: overrides.model, effort: overrides.effort, score: SCORE_BY_EFFORT[overrides.effort],
            confidence: 1, driver: "user-override", rationale: "Modelo e effort definidos explicitamente pelo usuário.",
            suggested_approach: "Executar a tarefa com o par solicitado pelo usuário.",
        };
    }
    else if (!input.contextoAdicional && /^(?:ol[aá]|oi|bom dia|boa tarde|boa noite|hello|hi)[!?.\s]*$/i.test(overrides.task)) {
        result = { model: "gpt-6-luna", effort: "low", score: 1, confidence: 1, driver: "local-rule",
            rationale: "Saudação isolada, sem tarefa técnica ou contexto adicional.", suggested_approach: "Responder diretamente." };
    }
    else {
        result = await obterDriver().classifyModelAndEffort({
            ...input,
            prompt: JSON.stringify({ tarefa: overrides.task || "Selecionar o parâmetro restante para uso geral.",
                modeloObrigatorio: overrides.model ?? null, effortObrigatorio: overrides.effort ?? null }),
        });
        // Piso solicitado pelo usuário; não há promoção high -> xhigh ou ligação max -> Astra.
        const model = overrides.model ?? result.model;
        if (!overrides.effort && model === "gpt-6.1-sol" && SCORE_BY_EFFORT[result.effort] < 3) {
            result = { ...result, effort: "high", rationale: `${result.rationale} Aplicado o piso high configurado para Sol.` };
        }
    }
    const effort = overrides.effort ?? result.effort;
    return { ...result, model: overrides.model ?? result.model, effort, score: SCORE_BY_EFFORT[effort],
        rationale: (overrides.model || overrides.effort) && result.driver !== "user-override"
            ? `${result.rationale} Override explícito preservado; parâmetro restante avaliado pela tarefa.` : result.rationale };
}
