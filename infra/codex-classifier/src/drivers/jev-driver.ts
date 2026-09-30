import type {
  ClassifierDriver,
  ChoiceInput,
  ChoiceResult,
  ScoreInput,
  ScoreResult,
  NoulInput,
  NoulResult,
} from "../types.js";

export class JevDriver implements ClassifierDriver {
  readonly nome = "jev-typesafe-ai";

  private getEndpoint(): string {
    return process.env.JEV_ENDPOINT ?? "https://api.typesafe.ai/v1/decide";
  }

  private getApiKey(): string {
    const key = process.env.JEV_API_KEY;
    if (!key) {
      throw new Error(
        "A chave JEV_API_KEY não foi encontrada nas variáveis de ambiente. " +
          "Configure JEV_API_KEY ou use CLASSIFIER_DRIVER=gemini para usar o Gemini Flash 3.8.",
      );
    }
    return key;
  }

  private async requisitarJev<T>(tipo: "choice" | "score" | "noul", payload: Record<string, unknown>): Promise<T> {
    const resposta = await fetch(this.getEndpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.getApiKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        primitive: tipo,
        ...payload,
      }),
    });

    if (!resposta.ok) {
      const erroTexto = await resposta.text();
      throw new Error(`Erro na API do Jev (${resposta.status}): ${erroTexto}`);
    }

    return (await resposta.json()) as T;
  }

  async choice<T extends string = string>(input: ChoiceInput<T>): Promise<ChoiceResult<T>> {
    const dados = await this.requisitarJev<{ choice: T; confidence: number }>("choice", {
      context: input.contexto,
      options: input.opcoes,
      criteria: input.criterio,
    });
    return {
      choice: dados.choice,
      confidence: dados.confidence,
      driver: this.nome,
    };
  }

  async score(input: ScoreInput): Promise<ScoreResult> {
    const min = input.min ?? 1;
    const max = input.max ?? 5;
    const dados = await this.requisitarJev<{ score: number; confidence: number }>("score", {
      context: input.contexto,
      criteria: input.criterio,
      scale: { min, max },
    });
    return {
      score: dados.score,
      min,
      max,
      confidence: dados.confidence,
      driver: this.nome,
    };
  }

  async noul(input: NoulInput): Promise<NoulResult> {
    const dados = await this.requisitarJev<{ result: boolean; probability: number }>("noul", {
      context: input.contexto,
      proposition: input.afirmacao,
    });
    return {
      result: dados.result,
      probability: dados.probability,
      driver: this.nome,
    };
  }

  async classifyModelAndEffort(input: {
    prompt: string;
    contextoAdicional?: string;
  }): Promise<{
    effort: "low" | "medium" | "high" | "xhigh" | "max";
    model: "gpt-6-luna" | "gpt-6.1-sol" | "gpt-6-astra";
    confidence: number;
    score: number;
    rationale: string;
    suggested_approach: string;
    driver: string;
  }> {
    const context = [
      input.prompt,
      input.contextoAdicional ? `Contexto: ${input.contextoAdicional}` : null,
    ]
      .filter(Boolean)
      .join("\n\n");

    const dados = await this.requisitarJev<{
      choice: "low" | "medium" | "high" | "xhigh" | "max";
      confidence: number;
    }>("choice", {
      context,
      options: ["low", "medium", "high", "xhigh", "max"],
      criteria: "Avaliar nível de raciocínio de IA necessário para a tarefa de desenvolvimento",
    });

    const scores: Record<string, number> = {
      low: 1,
      medium: 2,
      high: 3,
      xhigh: 4,
      max: 5,
    };

    const effort = dados.choice;
    const score = scores[effort] ?? 3;

    // Regra estrita: gpt-6-astra apenas para complexidade absurda
    let model: "gpt-6-luna" | "gpt-6.1-sol" | "gpt-6-astra" = "gpt-6.1-sol";
    const promptLower = input.prompt.toLowerCase();
    const isAbsurdamenteComplexo =
      effort === "max" &&
      (promptLower.includes("owasp") ||
        promptLower.includes("pentest") ||
        promptLower.includes("vulnerabilidade crítica") ||
        promptLower.includes("auditoria completa"));

    if (isAbsurdamenteComplexo) {
      model = "gpt-6-astra";
    } else if (effort === "low") {
      model = "gpt-6-luna";
    } else {
      model = "gpt-6.1-sol";
    }

    // Elevação de Reasoning Effort para o gpt-6.1-sol por maior economia
    let finalEffort = effort;
    let finalScore = score;
    if (model === "gpt-6.1-sol") {
      if (effort === "medium") {
        finalEffort = "high";
        finalScore = 3;
      } else if (effort === "high") {
        finalEffort = "xhigh";
        finalScore = 4;
      }
    }

    return {
      effort: finalEffort,
      model,
      score: finalScore,
      confidence: dados.confidence,
      rationale: `Classificado via Jev System-One para ${finalEffort.toUpperCase()} e modelo ${model}.`,
      suggested_approach:
        model === "gpt-6-luna"
          ? "Execução ágil e direta"
          : model === "gpt-6-astra"
            ? "Análise formal exaustiva e validação rigorosa de segurança"
            : "Planejamento estruturado e desenvolvimento com reasoning effort ampliado",
      driver: this.nome,
    };
  }

  async classifyReasoningEffort(input: {
    prompt: string;
    contextoAdicional?: string;
  }): Promise<{
    effort: "low" | "medium" | "high" | "xhigh" | "max";
    model: "gpt-6-luna" | "gpt-6.1-sol" | "gpt-6-astra";
    confidence: number;
    score: number;
    rationale: string;
    suggested_approach: string;
    driver: string;
  }> {
    return this.classifyModelAndEffort(input);
  }
}

