import type { CallLogEntry } from "./nexus";
import type { PreparedImage } from "./browser-image";
import { buildTimeline, computeCounts, parseWallTime, type Counts, type Duplicate, type NumberRepair, type Reading, type TimelineEvent } from "./timeline";
import { buildIncidents, incidentSources } from "./incidents";
import { trueCost, daysBetween, type CostResult } from "./cost";
import type { ClassifyItem, IncidentInput, RuleMatch, ScreenshotRead, Terms } from "./schemas";
import type { RegisterResult } from "./register";
import { isKnownRule } from "./rules";

export interface CaseForm { app?: string; company?: string; /** YYYY-MM-DD the money was received */ loanDate?: string; state?: string }
export interface Deps {
  /** POST JSON to one of our API routes and return the parsed body. Throws on network errors. */
  post: (path: string, body: unknown) => Promise<any>;
  concurrency?: number;
  /** Reads that already succeeded (by image id). Used so a retry only redoes what failed. */
  readCache?: Map<string, ScreenshotRead>;
  /** Defaults to the verified rule library. */
  isKnownRule?: (id: string) => boolean;
  onEvent?: (e: PipelineEvent) => void;
  now?: () => number;
  /** Readings that need no model read, such as the lines of an exported WhatsApp chat (parsed by code). */
  extraReadings?: Reading[];
}
export type PipelineEvent =
  | { type: "read"; id: string; ok: boolean; done: number; total: number; reading?: ScreenshotRead }
  | { type: "busy"; attempt: number }
  | { type: "stage"; stage: "timeline" | "classify" | "match" | "register" | "terms" | "done"; detail?: string }
  | { type: "log"; log: CallLogEntry };

export interface ReadFailure { id: string; name: string; error: string }
export interface Incident extends IncidentInput { classification: ClassifyItem | null }
export interface CaseResult {
  readings: Reading[];
  failures: ReadFailure[];
  events: TimelineEvent[];
  duplicates: Duplicate[];
  /** Phone numbers that were corrected because a digit looked dropped or added. Show these to the user. */
  numberRepairs: NumberRepair[];
  incidents: Incident[];
  /** incident id -> screenshot ids that show it */
  sources: Record<string, string[]>;
  unclassified: string[];
  counts: Counts;
  matches: RuleMatch[];
  droppedMatches: { rule_id: string; why: string }[];
  /** Rules attached by code from facts it computed (for example the register result), not by the model. */
  caseRules: { rule_id: string; reason: string }[];
  register: RegisterResult | null;
  terms: Terms | null;
  /** Terms are model-extracted: the user must confirm them before the cost is final. */
  cost: { result: CostResult; needsConfirmation: true } | null;
  elapsedMs: number;
  logs: CallLogEntry[];
}

async function pool<T>(n: number, jobs: (() => Promise<T>)[]): Promise<T[]> {
  const res = new Array<T>(jobs.length); let i = 0;
  await Promise.all(Array.from({ length: Math.max(1, n) }, async () => { while (i < jobs.length) { const k = i++; res[k] = await jobs[k](); } }));
  return res;
}
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runPipeline(images: PreparedImage[], form: CaseForm, deps: Deps): Promise<CaseResult> {
  const now = deps.now ?? (() => performance.now());
  const t0 = now();
  const logs: CallLogEntry[] = [];
  const emit = deps.onEvent ?? (() => {});
  const note = (l?: CallLogEntry | null) => { if (l) { logs.push(l); emit({ type: "log", log: l }); } };

  /** Network errors and 429/5xx are retried with backoff and jitter. Model/validation failures are returned as-is. */
  async function call(path: string, body: unknown): Promise<any> {
    let last: any = { ok: false, error: "Couldn't reach the service." };
    for (let a = 0; a < 5; a++) {
      try {
        const r = await deps.post(path, body);
        note(r?.log);
        // model "error" in the log means the upstream call itself failed (429, timeout, network): retry. Validation failures are not retried here.
        if (r?.ok === false && r.log?.model === "error") { last = r; throw new Error("upstream"); }
        return r;
      } catch (e) {
        if (a === 4) break;
        emit({ type: "busy", attempt: a + 1 });
        await sleep(Math.min(8000, 500 * 2 ** a) + Math.random() * 500);
      }
    }
    return last?.ok === false ? last : { ok: false, error: "The service is busy. Try again in a minute." };
  }

  // 1. Read each screenshot, in parallel
  let done = 0;
  const failures: ReadFailure[] = [];
  const readings: Reading[] = [...(deps.extraReadings ?? [])];
  await pool(deps.concurrency ?? 12, images.map((img) => async () => {
    const cached = deps.readCache?.get(img.id);
    const r = cached ? { ok: true, data: cached } : await call("/api/read", { image: img.dataUrl });
    if (r.ok && r.data) deps.readCache?.set(img.id, r.data);
    done++;
    if (r.ok && r.data) {
      const d = r.data as ScreenshotRead;
      readings.push({ id: img.id, hash: img.hash, kind: d.kind, platform: d.platform, sender: d.sender, recipient: d.recipient, recipient_is_contact: d.recipient_is_contact, datetime: d.datetime, text: d.text, calls: d.calls, amounts_ngn: d.amounts_ngn, confidence: d.confidence });
      emit({ type: "read", id: img.id, ok: true, done, total: images.length, reading: d });
    } else {
      failures.push({ id: img.id, name: img.name, error: r.error ?? "Couldn't read this screenshot." });
      emit({ type: "read", id: img.id, ok: false, done, total: images.length });
    }
  }));
  const order = new Map(images.map((im, i) => [im.id, i]));
  readings.sort((a, b) => (order.get(a.id) ?? -1) - (order.get(b.id) ?? -1));

  // 2 + 4. Timeline, dedupe, counts (code)
  emit({ type: "stage", stage: "timeline" });
  const { events, duplicates, numberRepairs } = buildTimeline(readings);
  const counts = computeCounts(events);
  const permissionIncidents: IncidentInput[] = readings.filter((r) => r.kind === "permission_screen").map((r) => ({
    id: `${r.id}:perm`, type: "permission_screen", sender: null, at: null, to_contact: null,
    text: r.text?.trim() ? `App permission screen. Visible text: ${r.text.slice(0, 400)}` : "App permission screen (its text could not be read).",
  }));
  const incidentInputs = [...buildIncidents(events), ...permissionIncidents];
  const sources = incidentSources(events, duplicates, Object.fromEntries(permissionIncidents.map((p) => [p.id, [p.id.split(":")[0]]])));

  // Terms extraction runs alongside classification: independent inputs.
  const offer = readings.filter((r) => r.kind === "loan_offer").sort((a, b) => b.confidence - a.confidence)[0];
  const offerImg = offer ? images.find((i) => i.id === offer.id) : undefined;
  const termsP = offerImg ? (emit({ type: "stage", stage: "terms" }), call("/api/terms", { image: offerImg.dataUrl })) : Promise.resolve(null);
  const registerP = form.app || form.company ? (emit({ type: "stage", stage: "register" }), call("/api/register", { app: form.app, company: form.company })) : Promise.resolve(null);

  // 3. Classify in batches of up to 15
  emit({ type: "stage", stage: "classify" });
  const cls = new Map<string, ClassifyItem>();
  // Long chats give hundreds of incidents: more batches in flight keeps the wall time flat (Nexus Ultra-fast handles the load).
  await pool(incidentInputs.length > 60 ? 12 : 4, chunk(incidentInputs, 15).map((batch) => async () => {
    const r = await call("/api/classify", { incidents: batch });
    if (r.ok) for (const x of r.data.results as ClassifyItem[]) cls.set(x.id, x);
  }));
  // The model sometimes leaves an incident out of its reply. Ask once more for just those.
  const left = incidentInputs.filter((i) => !cls.has(i.id));
  if (left.length) {
    await pool(6, chunk(left, 15).slice(0, 6).map((batch) => async () => {
      const r = await call("/api/classify", { incidents: batch });
      if (r.ok) for (const x of r.data.results as ClassifyItem[]) cls.set(x.id, x);
    }));
  }
  const incidents: Incident[] = incidentInputs.map((i) => ({ ...i, classification: cls.get(i.id) ?? null }));
  const unclassified = incidents.filter((i) => !i.classification).map((i) => i.id);

  // 5 + 6. Rule match (model), validated by code on the server
  emit({ type: "stage", stage: "match" });
  const matchInputs = incidents.filter((i) => i.classification).map((i) => ({ id: i.id, categories: i.classification!.categories, summary: i.classification!.summary }));
  const matches: RuleMatch[] = []; const droppedMatches: { rule_id: string; why: string }[] = [];
  await pool(matchInputs.length > 120 ? 6 : 2, chunk(matchInputs, 60).map((batch) => async () => {
    const r = await call("/api/match", { incidents: batch });
    if (r.ok) { matches.push(...r.data.matches); droppedMatches.push(...r.data.dropped); }
  }));

  // 7 + 8. Register and cost
  const reg = await registerP;
  const tr = await termsP;
  const terms: Terms | null = tr?.ok ? tr.data : null;
  let cost: CaseResult["cost"] = null;
  if (terms) {
    const repayments = terms.instalments.length ? terms.instalments : terms.total_repayable ? [terms.total_repayable] : [];
    const due = terms.due_dates.map(parseWallTime).filter((d): d is string => !!d).sort().pop();
    const days = due && form.loanDate ? daysBetween(form.loanDate, due) : NaN;
    cost = { result: trueCost({ applied: terms.amount_applied ?? undefined, received: terms.amount_received ?? undefined, repayments, days }), needsConfirmation: true };
  }
  const known = deps.isKnownRule ?? isKnownRule;
  const caseRules: CaseResult["caseRules"] = [];
  if (reg?.ok && reg.data.kind === "not_found" && known("deon-25-4"))
    caseRules.push({ rule_id: "deon-25-4", reason: "The lender was not found on the FCCPC register snapshot. The Regulations say a digital lender must be registered and licensed by the Commission, so check the lender's status with the FCCPC." });
  emit({ type: "stage", stage: "done" });
  return {
    readings, failures, events, duplicates, numberRepairs, incidents, sources, unclassified, counts, matches, droppedMatches, caseRules,
    register: reg?.ok ? reg.data : null, terms, cost, elapsedMs: now() - t0, logs,
  };
}

/** Per-purpose summary for the Routing panel. */
export function routingSummary(logs: CallLogEntry[]) {
  const by = new Map<string, CallLogEntry[]>();
  for (const l of logs) by.set(l.purpose, [...(by.get(l.purpose) ?? []), l]);
  const p50 = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
  return [...by].map(([purpose, ls]) => ({
    purpose, calls: ls.length, failed: ls.filter((l) => !l.ok).length,
    models: ls.reduce((m, l) => ((m[l.model] = (m[l.model] ?? 0) + 1), m), {} as Record<string, number>),
    p50_latency_ms: Math.round(p50(ls.map((l) => l.latency_ms))),
    tokens_per_s: Math.round(p50(ls.map((l) => l.tps))),
    est_cost_usd: ls.some((l) => l.est_cost_usd != null) ? ls.reduce((a, l) => a + (l.est_cost_usd ?? 0), 0) : null,
  }));
}
