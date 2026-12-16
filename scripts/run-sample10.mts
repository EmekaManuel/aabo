// Prompt 3 measurement: full pipeline on the 10-screenshot set, real model calls, route handlers called in-process.
// DEV ONLY: rules are stamped as verified IN MEMORY so rule_match can be measured. Nothing is written to rules.json.
import "dotenv/config";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { setLibraryForTesting } from "../lib/rules.ts";
import { runPipeline, routingSummary } from "../lib/pipeline.ts";

const raw = JSON.parse(readFileSync("rules/rules.json", "utf8"));
setLibraryForTesting(raw.map((r: any) => ({ ...r, verified_by: r.verified_by || "DEV-ONLY-NOT-VERIFIED", verified_on: r.verified_on || "2026-12-16" })));

const handlers: Record<string, (r: Request) => Promise<Response>> = {
  "/api/read": (await import("../app/api/read/route.ts")).POST,
  "/api/classify": (await import("../app/api/classify/route.ts")).POST,
  "/api/match": (await import("../app/api/match/route.ts")).POST,
  "/api/terms": (await import("../app/api/terms/route.ts")).POST,
  "/api/register": (await import("../app/api/register/route.ts")).POST,
};
const post = async (path: string, body: unknown) =>
  (await handlers[path](new Request("http://local" + path, { method: "POST", body: JSON.stringify(body) }))).json();

const dir = "fixtures/sample10";
const files = readdirSync(dir).filter((f) => f.endsWith(".png")).sort();
const gt = JSON.parse(readFileSync(`${dir}/ground-truth.json`, "utf8"));
const images = files.map((f) => {
  const buf = readFileSync(`${dir}/${f}`);
  return { id: f, name: f, dataUrl: `data:image/png;base64,${buf.toString("base64")}`, hash: createHash("sha256").update(buf).digest("hex"), originalBytes: buf.length };
});

const r = await runPipeline(images, { app: "Kobo Bridge", company: "Kobo Bridge Limited", loanDate: "2026-12-12" }, { post, concurrency: 10 });

// ---- scoring against ground truth
const byId = new Map(r.readings.map((x) => [x.id, x]));
const kindOk = files.filter((f) => byId.get(f)?.kind === gt.kinds[f]).length;
const dtOk = Object.entries<string>(gt.datetimes).filter(([f]) => { const t = byId.get(f)?.datetime; return t && require_parse(t) === gt.datetimes[f]; }).length;
import { parseWallTime } from "../lib/timeline.ts";
function require_parse(s: string) { return parseWallTime(s); }
const recOk = Object.entries<string>(gt.recipients).filter(([f, n]) => (byId.get(f)?.recipient ?? "").toLowerCase().includes(n.toLowerCase())).length;
const contactFlagOk = Object.keys(gt.recipients).filter((f) => byId.get(f)?.recipient_is_contact === true).length;
const catHits = r.incidents.filter((i) => i.type === "message").map((i) => {
  const src = i.id.split(":")[0]; const exp: string[] | undefined = gt.expectCategories[src];
  const got = i.classification?.categories ?? [];
  return { src, exp, got, ok: !!exp && exp.every((c) => got.includes(c as never)) };
});
const out = {
  elapsed_s: +(r.elapsedMs / 1000).toFixed(1),
  failures: r.failures,
  read: { kind_correct: `${kindOk}/${files.length}`, datetime_correct: `${dtOk}/${Object.keys(gt.datetimes).length}`, recipient_correct: `${recOk}/${Object.keys(gt.recipients).length}`, contact_flag_correct: `${contactFlagOk}/${Object.keys(gt.recipients).length}` },
  counts: { got: r.counts, expected: gt.counts, duplicates_found: r.duplicates.length, incidents: r.incidents.length },
  classification: { agree: `${catHits.filter((c) => c.ok).length}/${catHits.length}`, detail: catHits.filter((c) => !c.ok), calls: r.incidents.filter((i) => i.type === "call_group").map((i) => [i.text, i.classification?.categories]) },
  matches: r.matches.map((m) => ({ ...m })), dropped: r.droppedMatches, caseRules: r.caseRules,
  register: r.register, terms: r.terms,
  cost: r.cost && (r.cost.result.ok ? { cost: r.cost.result.cost, days: r.cost.result.days, simple_pct: +(r.cost.result.simpleAnnual * 100).toFixed(1), upfront: r.cost.result.upfrontDeducted } : r.cost.result),
  routing: routingSummary(r.logs),
  total_calls: r.logs.length,
};
console.log(JSON.stringify(out, null, 1));
writeFileSync("fixtures/sample10/run-result.json", JSON.stringify(out, null, 2));
