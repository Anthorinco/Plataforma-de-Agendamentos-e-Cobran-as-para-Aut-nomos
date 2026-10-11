export type ChoiceInput<T extends string = string> = Readonly<{
  contexto: string;
  opcoes: readonly T[];
  criterio?: string;
}>;

export type ChoiceResult<T extends string = string> = Readonly<{
  choice: T;
  confidence: number;
  driver: string;
}>;

export type ScoreInput = Readonly<{
  contexto: string;
  criterio: string;
  min?: number;
  max?: number;
}>;

export type ScoreResult = Readonly<{
  score: number;
  min: number;
  max: number;
  confidence: number;
  driver: string;
}>;

export type NoulInput = Readonly<{
  contexto: string;
  afirmacao: string;
}>;

export type NoulResult = Readonly<{
  result: boolean;
  probability: number;
  driver: string;
}>;

export const REASONING_EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
export type ReasoningEffortLevel = (typeof REASONING_EFFORTS)[number];

export const CODEX_MODELS = ["gpt-6-luna", "gpt-6.1-sol", "gpt-6-astra"] as const;
export type CodexModelSlug = (typeof CODEX_MODELS)[number];

export type ExecutionMode = "normal" | "fast";
export type OrchestrationProfile = "economic" | "sol-luna" | "astra-sol-fast";

export type RoutingStrategy = "direct" | "bounded-delegation";
export type RouteDecision = Readonly<{
  model: CodexModelSlug;
  effort: ReasoningEffortLevel;
  mode: ExecutionMode;
  reason: string;
  source: string;
  strategy: RoutingStrategy;
  maxWorkers: number;
  attempts: number;
  profile?: OrchestrationProfile;
}>;
export type RoutingOptions = Readonly<{
  previous?: Pick<RouteDecision, "model" | "effort" | "mode">;
  hasAttachments?: boolean;
  mode?: ExecutionMode;
  profile?: OrchestrationProfile;
}>;

export type ReasoningEffortInput = Readonly<{
  prompt: string;
  contextoAdicional?: string;
  sessionId?: string;
  previous?: RoutingOptions["previous"];
  hasAttachments?: boolean;
  mode?: ExecutionMode;
  profile?: OrchestrationProfile;
}>;

export type ReasoningEffortResult = Readonly<{
  effort: ReasoningEffortLevel;
  model?: CodexModelSlug;
  mode: ExecutionMode;
  confidence: number;
  score: number; // Posição do effort na escala 1 a 5; não é benchmark de complexidade.
  rationale: string;
  suggested_approach: string;
  driver: string;
}>;

export type ModelAndEffortResult = Readonly<{
  executionBrief?: string;
  strategy: RoutingStrategy;
  maxWorkers?: number;
  attempts?: number;
  reason?: string;
  source?: string;
  orchestration?: "economic";
  profile?: OrchestrationProfile;
  worker?: Readonly<{ model: CodexModelSlug; effort: ReasoningEffortLevel; mode: ExecutionMode }>;
  audit?: Readonly<{ model: "gpt-6.1-sol"; effort: "low"; adjusted: boolean }>;

  effort: ReasoningEffortLevel;
  model: CodexModelSlug;
  mode: ExecutionMode;
  confidence: number;
  score: number;
  rationale: string;
  suggested_approach: string;
  driver: string;
}>;

export interface ClassifierDriver {
  readonly nome: string;
  choice<T extends string = string>(input: ChoiceInput<T>): Promise<ChoiceResult<T>>;
  score(input: ScoreInput): Promise<ScoreResult>;
  noul(input: NoulInput): Promise<NoulResult>;
  classifyReasoningEffort(input: ReasoningEffortInput): Promise<ReasoningEffortResult>;
  classifyModelAndEffort(input: ReasoningEffortInput): Promise<ModelAndEffortResult>;
}
