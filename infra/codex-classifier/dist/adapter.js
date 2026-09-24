import { GeminiFlashDriver } from "./drivers/gemini-flash-driver.js";
import { JevDriver } from "./drivers/jev-driver.js";
let driverCache = null;
export function obterDriver() {
    if (driverCache)
        return driverCache;
    const escolha = (process.env.CLASSIFIER_DRIVER ?? "gemini").toLowerCase().trim();
    if (escolha === "jev") {
        driverCache = new JevDriver();
    }
    else {
        driverCache = new GeminiFlashDriver();
    }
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
    return obterDriver().classifyReasoningEffort(input);
}
export async function classificarModeloEEsforco(input) {
    return obterDriver().classifyModelAndEffort(input);
}
