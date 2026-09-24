import { GeminiFlashDriver } from "./drivers/gemini-flash-driver.js";
import { JevDriver } from "./drivers/jev-driver.js";
import type {
  ClassifierDriver,
  ChoiceInput,
  ChoiceResult,
  ScoreInput,
  ScoreResult,
  NoulInput,
  NoulResult,
} from "./types.js";

let driverCache: ClassifierDriver | null = null;

export function obterDriver(): ClassifierDriver {
  if (driverCache) return driverCache;

  const escolha = (process.env.CLASSIFIER_DRIVER ?? "gemini").toLowerCase().trim();
  if (escolha === "jev") {
    driverCache = new JevDriver();
  } else {
    driverCache = new GeminiFlashDriver();
  }
  return driverCache;
}

export async function classificarEscolha<T extends string = string>(
  input: ChoiceInput<T>,
): Promise<ChoiceResult<T>> {
  return obterDriver().choice(input);
}

export async function pontuarEscala(input: ScoreInput): Promise<ScoreResult> {
  return obterDriver().score(input);
}

export async function validarProposicao(input: NoulInput): Promise<NoulResult> {
  return obterDriver().noul(input);
}

export async function classificarEsforcoRaciocinio(
  input: import("./types.js").ReasoningEffortInput,
): Promise<import("./types.js").ReasoningEffortResult> {
  return obterDriver().classifyReasoningEffort(input);
}

export async function classificarModeloEEsforco(
  input: import("./types.js").ReasoningEffortInput,
): Promise<import("./types.js").ModelAndEffortResult> {
  return obterDriver().classifyModelAndEffort(input);
}


