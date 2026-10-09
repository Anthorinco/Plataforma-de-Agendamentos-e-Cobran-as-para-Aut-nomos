import { readFileSync } from "node:fs";
import type { OrchestrationProfile } from "./types.js";

export const PROFILES = ["economic", "sol-luna", "astra-sol-fast"] as const;
export const WORKHORSE = { model: "gpt-6-luna", effort: "max", mode: "normal" } as const;

// This is operator configuration, never inferred from a mention inside a prompt.
export function resolveProfile(explicit?: OrchestrationProfile): OrchestrationProfile {
  const file = process.env.CLASSIFIER_ORCHESTRATION_CONFIG ?? process.env.T3_ORCHESTRATOR_CONFIG;
  const value: unknown = explicit ?? (file
    ? JSON.parse(readFileSync(file, "utf8")).orchestration?.profile ?? "economic"
    : "economic");
  if (!PROFILES.includes(value as OrchestrationProfile)) throw new Error("Perfil de orquestração inválido.");
  // Migrate the old profile without retaining its unconditional fast authorization.
  return value === "astra-sol-fast" ? "sol-luna" : value as OrchestrationProfile;
}
