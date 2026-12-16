import { describe, it, expect, vi } from "vitest";
import { runPipeline } from "../lib/pipeline";
import { ScreenshotReadSchema } from "../lib/schemas";

const img = (id: string) => ({ id, name: `${id}.png`, dataUrl: `data:image/png;base64,${id}`, hash: id, originalBytes: 1 });
const okLog = { purpose: "screenshot_read", model: "m", latency_ms: 1, tokens_in: 1, tokens_out: 1, tps: 1, est_cost_usd: null, ok: true };
const errLog = { ...okLog, model: "error", ok: false };
const other = () => ScreenshotReadSchema.parse({ kind: "other" });

describe("failure handling", () => {
  it("retries upstream failures (429 storm) with backoff, then succeeds", async () => {
    vi.useFakeTimers();
    let n = 0;
    const busy: number[] = [];
    const p = runPipeline([img("a")], {}, { post: async () => (++n < 3 ? { ok: false, error: "429", log: errLog } : { ok: true, data: other(), log: okLog }), onEvent: (e) => { if (e.type === "busy") busy.push(e.attempt); } });
    await vi.runAllTimersAsync();
    const r = await p;
    vi.useRealTimers();
    expect(r.readings).toHaveLength(1);
    expect(busy).toEqual([1, 2]);
  });
  it("gives up cleanly after 5 tries and reports the screenshot as failed", async () => {
    vi.useFakeTimers();
    const p = runPipeline([img("a")], {}, { post: async () => ({ ok: false, error: "429", log: errLog }) });
    await vi.runAllTimersAsync();
    const r = await p;
    vi.useRealTimers();
    expect(r.failures).toHaveLength(1);
    expect(r.readings).toHaveLength(0);
  });
  it("does not retry a model/validation failure", async () => {
    let n = 0;
    const r = await runPipeline([img("a")], {}, { post: async () => { n++; return { ok: false, error: "Couldn't read", log: { ...okLog, ok: false } }; } });
    expect(n).toBe(1);
    expect(r.failures).toHaveLength(1);
  });
  it("handles 150 screenshots with bounded concurrency", async () => {
    let live = 0, peak = 0;
    const post = async () => { live++; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, 2)); live--; return { ok: true, data: other(), log: okLog }; };
    const r = await runPipeline(Array.from({ length: 150 }, (_, i) => img("i" + i)), {}, { post, concurrency: 20 });
    expect(r.readings).toHaveLength(150);
    expect(peak).toBeLessThanOrEqual(20);
    expect(r.counts.messages).toBe(0);
  });
  it("an unrelated screenshot (kind other) adds no incident", async () => {
    const r = await runPipeline([img("a")], {}, { post: async () => ({ ok: true, data: other(), log: okLog }) });
    expect(r.incidents).toHaveLength(0);
  });
});
