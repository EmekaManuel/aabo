// End-to-end: the real pipeline on the Kobo Bridge (sample) case with REAL model calls.
// Costs money and takes ~20 to 40 s, so it only runs with E2E=1:   E2E=1 pnpm test:e2e
import "dotenv/config";
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { runPipeline, type CaseResult } from "../lib/pipeline";
import { setLibraryForTesting, listRules } from "../lib/rules";
import { POST as read } from "../app/api/read/route";
import { POST as classify } from "../app/api/classify/route";
import { POST as match } from "../app/api/match/route";
import { POST as terms } from "../app/api/terms/route";
import { POST as register } from "../app/api/register/route";

const DIR = "fixtures/sample-case";
const run = process.env.E2E === "1" ? describe : describe.skip;

const handlers: Record<string, (r: Request) => Promise<Response>> = { "/api/read": read, "/api/classify": classify, "/api/match": match, "/api/terms": terms, "/api/register": register };
const post = async (path: string, body: unknown) => (await handlers[path](new Request("http://local" + path, { method: "POST", body: JSON.stringify(body) }))).json();

run("sample case end to end (real model calls)", () => {
  const gt = JSON.parse(readFileSync(`${DIR}/ground-truth.json`, "utf8"));
  const rawRules = JSON.parse(readFileSync("rules/rules.json", "utf8"));
  const loadedBeforeStamping = listRules().map((r) => r.id);
  let r: CaseResult;
  let wall = 0;

  beforeAll(async () => {
    // DEV ONLY: stamp rules as verified in memory so rule_match is exercised. rules.json is not modified.
    setLibraryForTesting(rawRules.map((x: any) => ({ ...x, verified_by: x.verified_by || "DEV-ONLY-NOT-VERIFIED", verified_on: x.verified_on || "2026-12-16" })));
    const images = readdirSync(DIR).filter((f) => f.endsWith(".png")).sort().map((f) => {
      const buf = readFileSync(`${DIR}/${f}`);
      return { id: f, name: f, dataUrl: `data:image/png;base64,${buf.toString("base64")}`, hash: createHash("sha256").update(buf).digest("hex"), originalBytes: buf.length };
    });
    const t0 = Date.now();
    r = await runPipeline(images, gt.form, { post, concurrency: 12 });
    wall = (Date.now() - t0) / 1000;
    writeFileSync(`${DIR}/last-run.json`, JSON.stringify({ wall_s: wall, counts: r.counts, duplicates: r.duplicates, failures: r.failures, unclassified: r.unclassified, caseRules: r.caseRules, numberRepairs: r.numberRepairs, matches: r.matches.length, dropped: r.droppedMatches }, null, 2));
    console.log(`E2E: ${images.length} screenshots in ${wall.toFixed(1)}s, ${r.logs.length} model calls`);
  }, 300_000);

  it("reads every screenshot", () => {
    expect(r.failures).toEqual([]);
    expect(r.readings).toHaveLength(gt.files.total); // every file is read; duplicates are removed later, in the timeline
  });
  it("finds both duplicates", () => expect(r.duplicates.length).toBe(gt.counts.duplicates));
  it("every call was read correctly (diff against ground truth)", () => {
    const key = (n: string, at: string | null) => `${n.replace(/\s+/g, "")}|${at}`;
    const got = new Set(r.events.filter((e) => e.type === "call").map((e) => key(e.sender ?? "", e.at)));
    const want = new Set<string>(gt.calls.map((c: any) => key(c.number, c.at)));
    const missing = [...want].filter((k) => !got.has(k)), extra = [...got].filter((k) => !want.has(k));
    if (missing.length || extra.length) writeFileSync(`${DIR}/last-failure.json`, JSON.stringify({ missing, extra, counts: r.counts, dups: r.duplicates }, null, 2));
    expect({ missing, extra }).toEqual({ missing: [], extra: [] });
  });
  it("counts match ground truth exactly", () => {
    const c = r.counts, g = gt.counts;
    expect(c.messages).toBe(g.messages);
    expect(c.calls).toBe(g.calls);
    expect(c.distinctContactsReached).toBe(g.distinctContactsReached);
    expect(c.outsideHoursEvents).toBe(g.outsideHoursEvents);
    expect(c.daysSpan).toBe(g.daysSpan);
    expect(c.undatedEvents).toBe(0);
    expect(c.messagesPerDay).toEqual(g.messagesPerDay);
    expect(c.callsPerDay).toEqual(g.callsPerDay);
    expect(r.incidents.length).toBe(g.incidents);
  });
  it("cost matches exactly", () => {
    expect(r.cost?.result.ok).toBe(true);
    const c = r.cost!.result;
    if (!c.ok) return;
    expect(c.cost).toBe(gt.cost.cost);
    expect(c.received).toBe(gt.cost.received);
    expect(c.days).toBe(gt.cost.days);
    expect(c.simpleAnnual * 100).toBeCloseTo(gt.cost.simpleAnnualPct, 0);
    expect(c.upfrontDeducted).toBe(gt.cost.applied - gt.cost.received);
  });
  it("register says not found for the fictional lender", () => expect(r.register?.kind).toBe("not_found"));
  it("categories agree with ground truth on at least 90% of messages", () => {
    const rows = Object.entries<any>(gt.messages).map(([file, m]) => {
      const own = `${file}:m`;
      const dup = r.duplicates.find((d) => d.id === own || d.id === file); // a duplicate's incident is kept under the other file's id
      const canonical = dup ? (dup.duplicateOf.endsWith(":m") ? dup.duplicateOf : `${dup.duplicateOf}:m`) : own;
      const inc = r.incidents.find((i) => i.id === canonical);
      const got = inc?.classification?.categories ?? [];
      return { file, ok: m.expectCategories.every((c: string) => (got as string[]).includes(c)), got, expect: m.expectCategories };
    });
    const agree = rows.filter((x) => x.ok).length / rows.length;
    console.log(`category agreement ${(agree * 100).toFixed(0)}%`, rows.filter((x) => !x.ok));
    writeFileSync(`${DIR}/last-agreement.json`, JSON.stringify({ agree, wall_s: wall, calls: r.logs.length }));
    expect(agree).toBeGreaterThanOrEqual(0.9);
    expect(r.unclassified).toEqual([]);
  });
  it("no unverified rule appears anywhere in the output", () => {
    const stamped = new Set(listRules().map((x) => x.id)); // verified-or-dev-stamped and with a url
    const used = [...r.matches.map((m) => m.rule_id), ...r.caseRules.map((c) => c.rule_id)];
    expect(used.length).toBeGreaterThan(0);
    for (const id of used) expect(stamped.has(id)).toBe(true);
    expect(used).not.toContain("constitution-37"); // has no URL, so it can never load
    // and with the real library, only genuinely verified rules were ever loaded
    for (const id of loadedBeforeStamping) expect(rawRules.find((x: any) => x.id === id)?.verified_by).toBeTruthy();
  });
  it("is fast enough to demo", () => expect(wall).toBeLessThan(60));
});
