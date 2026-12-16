import { describe, it, expect, vi } from "vitest";
import { runPipeline, routingSummary } from "../lib/pipeline";
import type { PreparedImage } from "../lib/browser-image";
import { ScreenshotReadSchema, ClassifySchema, TermsSchema, RuleMatchSchema } from "../lib/schemas";

const img = (id: string, hash = id): PreparedImage => ({ id, name: `${id}.png`, dataUrl: `data:image/png;base64,${id}`, hash, originalBytes: 1 });
const log = (purpose: string, model = "m1") => ({ purpose, model, latency_ms: 100, tokens_in: 10, tokens_out: 10, tps: 100, est_cost_usd: null, ok: true });

const reads: Record<string, unknown> = {
  "data:image/png;base64,a": { kind: "message", sender: "0803", recipient: "Mrs Okafor", recipient_is_contact: true, datetime: "12 Dec 2026, 9:41 PM", text: "Chidi is a thief" },
  "data:image/png;base64,b": { kind: "message", sender: "0803", recipient: "Pastor Ben", recipient_is_contact: true, datetime: "13 Dec 2026, 10:00 AM", text: "Chidi owes money" },
  "data:image/png;base64,c": { kind: "call_log", calls: [{ number: "0805", datetime: "14 Dec 2026, 10:30 PM", missed: true }] },
  "data:image/png;base64,offer": { kind: "loan_offer", amounts_ngn: [10000, 8500, 13000] },
};

function mockPost(opts: { failRead?: string } = {}) {
  const calls: string[] = [];
  return {
    calls,
    post: async (path: string, body: any) => {
      calls.push(path);
      if (path === "/api/read") {
        if (body.image.endsWith(opts.failRead ?? "~none~")) return { ok: false, error: "Couldn't read this screenshot.", log: { ...log("screenshot_read"), ok: false } };
        return { ok: true, data: ScreenshotReadSchema.parse(reads[body.image]), log: log("screenshot_read") };
      }
      if (path === "/api/classify") {
        return { ok: true, data: { results: body.incidents.map((i: any) => ClassifySchema.shape.results.element.parse({ id: i.id, categories: [i.type === "call_group" ? "excessive_contact" : "contact_shaming"], severity: "high", summary: `Incident ${i.id}` })), missing: [] }, log: log("incident_classify") };
      }
      if (path === "/api/match") return { ok: true, data: { matches: [{ incident_ids: [body.incidents[0].id], rule_id: "deon-21a", reason: "may apply" }], dropped: [] }, log: log("rule_match", "m2") };
      if (path === "/api/terms") return { ok: true, data: TermsSchema.parse({ amount_applied: 10000, amount_received: 8500, total_repayable: 13000, due_dates: ["19 Dec 2026"] }), log: log("terms_extract") };
      if (path === "/api/register") return { ok: true, data: { kind: "not_found", message: "Not found" } };
      throw new Error("unexpected " + path);
    },
  };
}

describe("pipeline (mocked API)", () => {
  it("runs every stage and computes counts and cost in code", async () => {
    const m = mockPost();
    const r = await runPipeline([img("a"), img("b"), img("c"), img("offer")], { app: "Kobo Bridge", loanDate: "2026-12-12" }, { post: m.post, concurrency: 2 });
    expect(r.readings).toHaveLength(4);
    expect(r.counts.messages).toBe(2);
    expect(r.counts.calls).toBe(1);
    expect(r.counts.distinctContactsReached).toBe(2);
    expect(r.incidents).toHaveLength(3);
    expect(r.unclassified).toEqual([]);
    expect(r.matches).toHaveLength(1);
    expect(r.register).toEqual({ kind: "not_found", message: "Not found" });
    expect(r.cost?.needsConfirmation).toBe(true);
    const c = r.cost!.result;
    expect(c.ok && c.cost).toBe(4500);
    expect(c.ok && c.days).toBe(7);
    expect(new Set(m.calls)).toEqual(new Set(["/api/read", "/api/classify", "/api/match", "/api/terms", "/api/register"]));
  });
  it("attaches the register rule from code, only when the lender is not found and the rule is verified", async () => {
    const m = mockPost();
    const withRule = await runPipeline([img("a")], { app: "X" }, { post: m.post, isKnownRule: (id) => id === "deon-25-4" });
    expect(withRule.caseRules.map((c) => c.rule_id)).toEqual(["deon-25-4"]);
    const noRule = await runPipeline([img("a")], { app: "X" }, { post: m.post, isKnownRule: () => false });
    expect(noRule.caseRules).toEqual([]);
  });
  it("turns a permission screen into an incident", async () => {
    const p = { ...reads };
    p["data:image/png;base64,perm"] = { kind: "permission_screen", text: "Read your contacts" };
    const m = mockPost(); const post = m.post;
    const r = await runPipeline([img("perm")], {}, { post: (path: string, body: any) => path === "/api/read" ? Promise.resolve({ ok: true, data: ScreenshotReadSchema.parse(p[body.image]), log: log("screenshot_read") }) : post(path, body) });
    expect(r.incidents.map((i) => i.type)).toEqual(["permission_screen"]);
    expect(r.incidents[0].text).toContain("Read your contacts");
  });
  it("dedupes identical images and does not call the model for the duplicate's incidents", async () => {
    const m = mockPost();
    const r = await runPipeline([img("a"), img("a", "a")].map((x, i) => ({ ...x, id: i ? "a2" : "a", dataUrl: "data:image/png;base64,a" })), {}, { post: m.post });
    expect(r.duplicates).toHaveLength(1);
    expect(r.incidents).toHaveLength(1);
  });
  it("reports unreadable screenshots and keeps going", async () => {
    const m = mockPost({ failRead: "b" });
    const r = await runPipeline([img("a"), img("b")], {}, { post: m.post });
    expect(r.failures).toEqual([{ id: "b", name: "b.png", error: "Couldn't read this screenshot." }]);
    expect(r.readings).toHaveLength(1);
  });
  it("skips cost when there is no loan offer, and register when no app or company", async () => {
    const m = mockPost();
    const r = await runPipeline([img("a")], {}, { post: m.post });
    expect(r.cost).toBeNull();
    expect(r.register).toBeNull();
    expect(m.calls).not.toContain("/api/terms");
    expect(m.calls).not.toContain("/api/register");
  });
  it("retries network errors then gives up without throwing", async () => {
    let n = 0;
    vi.useFakeTimers();
    const p = runPipeline([img("a")], {}, { post: async () => { n++; throw new Error("net"); } });
    await vi.runAllTimersAsync();
    const r = await p;
    vi.useRealTimers();
    expect(n).toBe(5);
    expect(r.failures).toHaveLength(1);
  });
  it("re-asks once for incidents the model left out of its classify reply", async () => {
    const m = mockPost(); let first = true; const sizes: number[] = [];
    const post = async (path: string, body: any) => {
      if (path === "/api/classify") {
        sizes.push(body.incidents.length);
        const res: any = await m.post(path, body);
        if (first) { first = false; res.data.results = res.data.results.slice(1); } // drop one
        return res;
      }
      return m.post(path, body);
    };
    const r = await runPipeline([img("a"), img("b"), img("c")], {}, { post });
    expect(sizes).toEqual([3, 1]);
    expect(r.unclassified).toEqual([]);
  });
  it("maps incidents to their screenshots, including duplicates, and reuses cached reads", async () => {
    const m = mockPost(); const cache = new Map();
    const a2 = { ...img("a2"), dataUrl: "data:image/png;base64,a" };
    const r = await runPipeline([img("a"), a2, img("c")], {}, { post: m.post, readCache: cache });
    expect(r.sources["a:m"].sort()).toEqual(["a", "a2"]);
    expect(Object.values(r.sources).flat()).toContain("c");
    const before = m.calls.filter((c) => c === "/api/read").length;
    await runPipeline([img("a"), a2, img("c")], {}, { post: m.post, readCache: cache });
    expect(m.calls.filter((c) => c === "/api/read").length).toBe(before); // all served from cache
  });
  it("summarises routing per purpose", async () => {
    const m = mockPost();
    const r = await runPipeline([img("a"), img("b")], {}, { post: m.post });
    const s = routingSummary(r.logs);
    expect(s.find((x) => x.purpose === "screenshot_read")?.calls).toBe(2);
    expect(s.find((x) => x.purpose === "rule_match")?.models).toEqual({ m2: 1 });
  });
});

describe("schemas", () => {
  it("fills defaults and rejects bad enums", () => {
    expect(ScreenshotReadSchema.parse({ kind: "message" }).calls).toEqual([]);
    expect(ScreenshotReadSchema.safeParse({ kind: "weird" }).success).toBe(false);
  });
  it("truncates summaries to 25 words", () => {
    const long = Array.from({ length: 40 }, (_, i) => `w${i}`).join(" ");
    const r = ClassifySchema.parse({ results: [{ id: "1", categories: ["threat"], severity: "low", summary: long }] });
    expect(r.results[0].summary.split(" ")).toHaveLength(25);
  });
  it("rejects unknown categories", () => {
    expect(ClassifySchema.safeParse({ results: [{ id: "1", categories: ["made_up"], severity: "low", summary: "x" }] }).success).toBe(false);
  });
  it("accepts an empty match list", () => expect(RuleMatchSchema.parse({ matches: [] }).matches).toEqual([]));
});
