import OpenAI from "openai";
import type { ZodType } from "zod";

export type Purpose =
  | "screenshot_read"
  | "incident_classify"
  | "rule_match"
  | "terms_extract"
  | "draft_docs"
  | "ask"
  | "spike";

export interface CallLogEntry {
  purpose: Purpose;
  model: string; // from the response `model` field, never assumed
  latency_ms: number;
  tokens_in: number;
  tokens_out: number;
  tps: number;
  est_cost_usd: number | null; // null until pricing is confirmed from a real response/docs
  ok: boolean;
}

export const callLog: CallLogEntry[] = [];

export const BASE_URL = "https://api.fireworks.ai/inference/v1";

// Pricing per 1M tokens by model id. Filled from real docs/responses only (see PROGRESS.md).
// Source: fireworks.ai/pricing, Standard tier, checked 2026-12-16. Matched by model-id prefix.
// APPROXIMATE: the page lists display names ("DeepSeek V4.1 Flash", "GLM 5.3"), not the exact ids
// returned by Nexus Auto (e.g. "deepseek-v4p1-flash-1214-ultrafast"), and it publishes no Nexus Auto price.
export const PRICING_USD_PER_M: Record<string, { in: number; out: number }> = {
  "deepseek-v4p1-flash": { in: 0.3, out: 1.2 },
  "glm-5p3-flash": { in: 0.15, out: 0.5 },
  "glm-5p3": { in: 1.4, out: 4.4 },
};

export function makeClient(): OpenAI {
  const apiKey = process.env.FIREWORKS_API_KEY ?? process.env.NEXUS_API_KEY;
  if (!apiKey) throw new Error("FIREWORKS_API_KEY (or NEXUS_API_KEY) is not set");
  const defaultHeaders: Record<string, string> = {};
  // Closed-model keys are only forwarded when explicitly enabled.
  const closed = process.env.USE_CLOSED_MODELS === "1";
  if (closed && process.env.ANTHROPIC_API_KEY) defaultHeaders["x-anthropic-api-key"] = process.env.ANTHROPIC_API_KEY;
  if (closed && process.env.OPENAI_API_KEY) defaultHeaders["x-openai-api-key"] = process.env.OPENAI_API_KEY;
  // 30 s timeout and one SDK retry (which honours 429 Retry-After): stalls of 60 to 250 s were seen upstream, and a hung call must not eat the route's 60 s budget.
  return new OpenAI({ apiKey, baseURL: BASE_URL, defaultHeaders, timeout: 30_000, maxRetries: 1 });
}

export interface CallArgs<T> {
  purpose: Purpose;
  messages: OpenAI.Chat.ChatCompletionMessageParam[];
  schema?: ZodType<T>;
  tools?: OpenAI.Chat.ChatCompletionTool[];
  model?: string; // default "auto"; only override for a pinned step recorded in PROGRESS.md
  responseFormat?: OpenAI.Chat.ChatCompletionCreateParams["response_format"];
  /** Fireworks reasoning control. Measured in Prompt 7: "none" cuts about 800 hidden reasoning tokens per extraction call (5.8 s to 2.3 s). */
  reasoningEffort?: "none" | "low" | "medium" | "high";
}

export interface CallResult<T> {
  data: T | null;
  raw: string;
  model: string;
  message: OpenAI.Chat.ChatCompletionMessage | null;
  error?: string;
  log: CallLogEntry;
}

function estimateCost(model: string, tin: number, tout: number): number | null {
  const key = Object.keys(PRICING_USD_PER_M).filter((k) => model.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  const p = key ? PRICING_USD_PER_M[key] : undefined;
  return p ? (tin * p.in + tout * p.out) / 1e6 : null;
}

function stripFence(s: string): string {
  const m = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (m ? m[1] : s).trim();
}

export async function callModel<T = unknown>(
  args: CallArgs<T>,
  client: OpenAI = makeClient(),
): Promise<CallResult<T>> {
  const messages = [...args.messages];
  let last: CallResult<T> | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const t0 = performance.now();
    let res: OpenAI.Chat.ChatCompletion;
    try {
      res = await client.chat.completions.create({
        model: args.model ?? "auto",
        messages,
        tools: args.tools,
        response_format: args.responseFormat,
        ...(args.reasoningEffort ? { reasoning_effort: args.reasoningEffort } : {}),
      } as OpenAI.Chat.ChatCompletionCreateParamsNonStreaming);
    } catch (e) {
      const latency_ms = performance.now() - t0;
      const log: CallLogEntry = {
        purpose: args.purpose, model: "error", latency_ms,
        tokens_in: 0, tokens_out: 0, tps: 0, est_cost_usd: null, ok: false,
      };
      callLog.push(log);
      last = { data: null, raw: "", model: "error", message: null, error: String(e), log };
      break; // the client retries with backoff; looping here could exceed the route's time limit
    }
    const latency_ms = performance.now() - t0;
    const msg = res.choices[0]?.message ?? null;
    const raw = msg?.content ?? "";
    const tin = res.usage?.prompt_tokens ?? 0;
    const tout = res.usage?.completion_tokens ?? 0;
    const model = res.model;

    let data: T | null = null;
    let error: string | undefined;
    if (args.schema && !msg?.tool_calls?.length) {
      try {
        data = args.schema.parse(JSON.parse(stripFence(raw)));
      } catch (e) {
        error = String(e);
      }
    }
    const ok = !error;
    const log: CallLogEntry = {
      purpose: args.purpose, model, latency_ms,
      tokens_in: tin, tokens_out: tout,
      tps: latency_ms > 0 ? tout / (latency_ms / 1000) : 0,
      est_cost_usd: estimateCost(model, tin, tout), ok,
    };
    callLog.push(log);
    last = { data, raw, model, message: msg, error, log };
    if (ok) return last;
    messages.push({ role: "assistant", content: raw });
    messages.push({ role: "user", content: `Your reply failed validation: ${error}. Reply again with valid JSON only.` });
  }
  return last!;
}
