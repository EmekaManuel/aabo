// Prompt 7: stage timing of the full sample case (33 screenshots), real calls, in-process routes. DEV ONLY (rules stamped in memory).
import "dotenv/config";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { setLibraryForTesting } from "../lib/rules.ts";
import { runPipeline } from "../lib/pipeline.ts";
const raw = JSON.parse(readFileSync("rules/rules.json", "utf8"));
setLibraryForTesting(raw.map((r: any) => ({ ...r, verified_by: r.verified_by || "DEV", verified_on: r.verified_on || "2026-12-16" })));
const H: Record<string, any> = { "/api/read": (await import("../app/api/read/route.ts")).POST, "/api/classify": (await import("../app/api/classify/route.ts")).POST, "/api/match": (await import("../app/api/match/route.ts")).POST, "/api/terms": (await import("../app/api/terms/route.ts")).POST, "/api/register": (await import("../app/api/register/route.ts")).POST };
const post = async (p: string, b: unknown) => (await H[p](new Request("http://l" + p, { method: "POST", body: JSON.stringify(b) }))).json();
const dir = process.argv[2] ?? "/private/tmp/claude-501/s/840985535627/scratchpad/w1280";
const images = readdirSync(dir).filter((f) => f.endsWith(".jpg")).sort().map((f) => { const b = readFileSync(`${dir}/${f}`); return { id: f, name: f, dataUrl: "data:image/jpeg;base64," + b.toString("base64"), hash: createHash("sha256").update(b).digest("hex"), originalBytes: b.length }; });
const t0 = Date.now(); const marks: string[] = [];
const r = await runPipeline(images, { app: "Kobo Bridge", company: "Kobo Bridge Limited", loanDate: "2026-12-12" }, { post, concurrency: +(process.argv[3] ?? 20), onEvent: (e: any) => { if (e.type === "stage") marks.push(`${e.stage}@${((Date.now() - t0) / 1000).toFixed(1)}s`); } });
const by: Record<string, number[]> = {}; for (const l of r.logs) (by[l.purpose] ??= []).push(l.latency_ms);
console.log(`TOTAL ${((Date.now() - t0) / 1000).toFixed(1)}s | stages: ${marks.join(" ")} | incidents ${r.incidents.length} | calls ${r.logs.length}`);
for (const [k, v] of Object.entries(by)) console.log(`  ${k}: n=${v.length} max ${Math.round(Math.max(...v))}ms`);
