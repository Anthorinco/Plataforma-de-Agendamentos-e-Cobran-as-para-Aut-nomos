import { CodexDriver } from "./drivers/codex-driver.js";
import { extractOverrides, ROUTING_AUDITOR, SCORE_BY_EFFORT, validateInput } from "./policy.js";
import { resolveMode } from "./mode.js";
import { route } from "./routing.js";
import { resolveProfile, WORKHORSE } from "./profiles.js";
import type {
  ClassifierDriver,
  ChoiceInput,
  ChoiceResult,
  ScoreInput,
  ScoreResult,
  NoulInput,
  NoulResult,
  ModelAndEffortResult,
  ReasoningEffortInput,
} from "./types.js";

let driverCache: ClassifierDriver | null = null;

export function obterDriver(): ClassifierDriver {
  if (driverCache) return driverCache;

  const escolha = (process.env.CLASSIFIER_DRIVER ?? "codex").toLowerCase().trim();
  if (escolha !== "codex") throw new Error("Use CLASSIFIER_DRIVER=codex. Gemini e Jev não são mais utilizados.");
  driverCache = new CodexDriver();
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
  input: ReasoningEffortInput,
): Promise<ModelAndEffortResult> {
  return classificarModeloEEsforco(input);
}

const cache = new Map<string, { result: ModelAndEffortResult; expires: number }>();
const pending = new Map<string, Promise<ModelAndEffortResult>>();

export async function classificarModeloEEsforco(
  input: ReasoningEffortInput,
  options: { signal?: AbortSignal } = {},
): Promise<ModelAndEffortResult> {
  options.signal?.throwIfAborted();
  if (process.env.CLASSIFIER_ACTIVE === "1") throw new Error("Classificação recursiva bloqueada.");
  const validated = { ...validateInput(input), profile: resolveProfile(input.profile) };
  const overrides = extractOverrides(validated.prompt);
  // A native tier, previous recommendation or programmatic proposal is not user consent.
  const mode = resolveMode(validated.sessionId, overrides.mode);
  const proposal = route(validated.prompt, { previous: validated.previous, hasAttachments: validated.hasAttachments, mode, profile: validated.profile });
  const key = JSON.stringify({ ...validated, proposal });
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return { ...hit.result };
  const current = options.signal ? undefined : pending.get(key);
  if (current) return { ...await current };

  const promise = classify(validated, proposal, options.signal);
  if (!options.signal) pending.set(key, promise);
  try {
    const result = await promise;
    options.signal?.throwIfAborted();
    if (cache.size >= 128) cache.delete(cache.keys().next().value!);
    cache.set(key, { result, expires: Date.now() + 5 * 60 * 1000 });
    return { ...result };
  } finally {
    if (!options.signal) pending.delete(key);
  }
}

async function classify(input: ReasoningEffortInput, proposal: ReturnType<typeof route>, signal?: AbortSignal): Promise<ModelAndEffortResult> {
  const overrides = extractOverrides(input.prompt);
  if (!overrides.task && overrides.mode && !overrides.model && !overrides.effort && !input.contextoAdicional) {
    return { ...proposal, orchestration: "economic", score: SCORE_BY_EFFORT[proposal.effort], confidence: 1,
      driver: "control-only", rationale: proposal.reason, suggested_approach: "Aplicar o modo solicitado à conversa." };
  }
  // One semantic call: audit the shared proposal using the exact user-requested pair.
  // CLASSIFIER_MODEL controls primitive tools, never this auditor.
  const auditor = new CodexDriver(ROUTING_AUDITOR);
  const mandatoryModel = overrides.model ?? (input.profile === 'sol-luna' && proposal.model !== 'gpt-6-luna' ? 'gpt-6.1-sol' : null);
  const result = await auditor.auditRouting({ task: overrides.task || "Selecionar o parâmetro restante para uso geral.",
    context: input.contextoAdicional ?? null, proposal, previous: input.previous ?? null,
    hasAttachments: input.hasAttachments ?? false,
    profile: input.profile,
    mandatory: { model: mandatoryModel, effort: overrides.effort ?? null } }, signal);
  const model = mandatoryModel ?? (input.profile === 'sol-luna' && result.model === 'gpt-6-astra' ? 'gpt-6.1-sol' : result.model);
  const effort = overrides.effort ?? result.effort;
  const finalEffort = !overrides.effort && model === "gpt-6.1-sol" && SCORE_BY_EFFORT[effort] < 3 ? "high" : effort;
  const strategy = model === "gpt-6-luna" ? "direct" : result.strategy;
  const rationale = result.rationale + (overrides.model || overrides.effort ? " Override explícito preservado." : "");
  return { ...result, model, effort: finalEffort, mode: proposal.mode, strategy,
    score: SCORE_BY_EFFORT[finalEffort], reason: rationale, rationale,
    source: overrides.model || overrides.effort ? "user-override" : "auditor", profile: input.profile,
    ...(input.profile === 'sol-luna' ? { worker: WORKHORSE } : {}),
    orchestration: "economic", maxWorkers: model === "gpt-6-luna" ? 0 : strategy === "bounded-delegation" ? 2 : 1,
    attempts: 2, audit: { ...ROUTING_AUDITOR,
      adjusted: model !== proposal.model || finalEffort !== proposal.effort || strategy !== proposal.strategy } };
}
