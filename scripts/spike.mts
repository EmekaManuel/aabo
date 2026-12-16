import "dotenv/config";
import { chromium } from "playwright";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { z } from "zod";
import { callModel, callLog, makeClient } from "../lib/nexus.ts";

const only = process.argv[2] ?? "all";
const want = (n: string) => only === "all" || only === n;
const out: Record<string, unknown> = existsSync("fixtures/spike/results.json")
  ? JSON.parse(readFileSync("fixtures/spike/results.json", "utf8")) : {};
const save = () => writeFileSync("fixtures/spike/results.json", JSON.stringify(out, null, 2));
const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };
const tally = (xs: string[]) => xs.reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {} as Record<string, number>);
async function pool<T>(n: number, items: (() => Promise<T>)[]): Promise<T[]> {
  const res: T[] = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; res[k] = await items[k](); } }));
  return res;
}

// ---------- sample screenshots ----------
const SHOTS = {
  sms: { file: "sms.png", expect: ["QuickCash", "thief", "Chidi", "0803", "Pay"], html: `<body style="font-family:Arial;width:390px;background:#fff;margin:0"><div style="background:#075e54;color:#fff;padding:14px">+234 803 555 0142</div><div style="padding:14px"><div style="background:#e5e5ea;border-radius:14px;padding:10px;margin:6px 0">Hello Mrs Okafor, Chidi Eze is a thief. He took money from QuickCash NG and refuses to Pay. We go disgrace him.</div><div style="color:#888;font-size:12px">12 Dec 2026, 9:41 PM</div></div><div style="position:fixed;bottom:10px;right:10px;color:red;border:2px solid red;padding:4px;transform:rotate(-8deg)">SAMPLE</div></body>` },
  whatsapp: { file: "whatsapp.png", expect: ["police", "arrest", "Chidi", "13 Dec"], html: `<body style="font-family:Arial;width:390px;background:#ece5dd;margin:0;height:300px"><div style="background:#075e54;color:#fff;padding:14px">Recovery QuickCash</div><div style="padding:14px"><div style="background:#dcf8c6;border-radius:10px;padding:10px;width:80%;margin-left:auto">Chidi pay ₦13,000 today or police will arrest you. Your contacts will know.</div><div style="text-align:right;color:#666;font-size:12px">13 Dec 2026, 10:15 PM</div></div><div style="position:fixed;bottom:10px;right:10px;color:red;border:2px solid red;padding:4px">SAMPLE</div></body>` },
  calllog: { file: "calllog.png", expect: ["0805 111 2233", "0805 111 2244", "Missed"], html: `<body style="font-family:Arial;width:390px;background:#fff;margin:0"><div style="padding:14px;font-size:20px">Recents</div>${[["0805 111 2233","Missed","10:52 PM"],["0805 111 2233","Missed","10:41 PM"],["0805 111 2244","Missed","9:03 PM"],["0805 111 2233","Missed","8:30 PM"]].map(r => `<div style="padding:10px 14px;border-bottom:1px solid #eee"><b style="color:#c00">${r[0]}</b><br><span style="color:#666">${r[1]} · Today ${r[2]}</span></div>`).join("")}<div style="position:fixed;bottom:10px;right:10px;color:red;border:2px solid red;padding:4px">SAMPLE</div></body>` },
} as const;

async function render() {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 520 } });
  for (const s of Object.values(SHOTS)) { await pg.setContent(s.html); await pg.screenshot({ path: `fixtures/spike/${s.file}` }); }
  await b.close();
}
const dataUrl = (f: string) => `data:image/png;base64,${readFileSync(`fixtures/spike/${f}`).toString("base64")}`;

const ReadSchema = z.object({
  kind: z.enum(["message", "call_log", "loan_offer", "permission_screen", "receipt", "other"]),
  sender: z.string().nullable(), datetime: z.string().nullable(), text: z.string().nullable(),
  calls: z.array(z.object({ number: z.string(), datetime: z.string().nullable(), missed: z.boolean() })),
});
const READ_PROMPT = `Read this phone screenshot. Reply with JSON only: {"kind":"message|call_log|loan_offer|permission_screen|receipt|other","sender":string|null,"datetime":string|null,"text":string|null (exact visible text),"calls":[{"number":string,"datetime":string|null,"missed":boolean}]}`;
const readOnce = (f: string) => callModel({ purpose: "screenshot_read", schema: ReadSchema, messages: [{ role: "user", content: [{ type: "text", text: READ_PROMPT }, { type: "image_url", image_url: { url: dataUrl(f) } }] }] });

async function main() {
  if (want("images") || want("conc") || want("pdf")) await render();

  if (want("json")) {
    const S = z.object({ category: z.enum(["threat", "shaming", "other"]), severity: z.enum(["low", "medium", "high"]) });
    const msg = [{ role: "user" as const, content: `Classify this message. JSON only {"category":"threat|shaming|other","severity":"low|medium|high"}: "Pay today or police will arrest you."` }];
    const A = await pool(5, Array.from({ length: 20 }, () => () => callModel({ purpose: "spike", schema: S, messages: msg, responseFormat: { type: "json_object" } })));
    const B = await pool(5, Array.from({ length: 20 }, () => () => callModel({ purpose: "spike", schema: S, messages: msg })));
    out.json = {
      json_object: { ok: A.filter(r => r.data).length, err: A.find(r => r.error)?.error?.slice(0, 200) },
      prompt_only: { ok: B.filter(r => r.data).length, err: B.find(r => r.error)?.error?.slice(0, 200) },
      models: tally([...A, ...B].map(r => r.model)),
    };
    // json_schema support probe
    try {
      const r = await makeClient().chat.completions.create({ model: "auto", messages: msg, response_format: { type: "json_schema", json_schema: { name: "c", schema: { type: "object", properties: { category: { type: "string" } }, required: ["category"] } } } as never });
      (out.json as any).json_schema = { ok: true, model: r.model, content: r.choices[0].message.content };
    } catch (e) { (out.json as any).json_schema = { ok: false, err: String(e).slice(0, 200) }; }
    console.log("json", out.json); save();
  }

  if (want("images")) {
    const res: Record<string, unknown> = {};
    for (const [k, s] of Object.entries(SHOTS)) {
      const rs = await pool(5, Array.from({ length: 10 }, () => () => readOnce(s.file)));
      const hits = rs.map(r => r.data ? s.expect.filter(e => JSON.stringify(r.data).toLowerCase().includes(e.toLowerCase())).length / s.expect.length : 0);
      res[k] = { schema_ok: rs.filter(r => r.data).length, mean_field_accuracy: +(hits.reduce((a, b) => a + b, 0) / hits.length).toFixed(2), models: tally(rs.map(r => r.model)), err: rs.find(r => r.error)?.error?.slice(0, 250), sample: rs.find(r => r.data)?.data };
    }
    out.images = res; console.log("images", JSON.stringify(res, null, 1)); save();
  }

  if (want("tools")) {
    const r = await callModel({ purpose: "spike", messages: [{ role: "user", content: "How many incidents are in case C-7? Use the tool." }], tools: [{ type: "function", function: { name: "get_incident_count", description: "Count incidents for a case", parameters: { type: "object", properties: { case_id: { type: "string" } }, required: ["case_id"] } } }] });
    out.tools = { model: r.model, tool_calls: r.message?.tool_calls ?? null, raw: r.raw.slice(0, 200), err: r.error };
    console.log("tools", JSON.stringify(out.tools)); save();
  }

  if (want("routing")) {
    const easy = Array.from({ length: 10 }, (_, i) => () => callModel({ purpose: "incident_classify", messages: [{ role: "user", content: `Classify in one word (threat/shaming/other): "${["Pay or we call your boss", "Chidi is a thief", "Your loan is due Friday", "ole! we go post your picture", "Hello, reminder", "police go arrest you", "thank you for paying", "we told your church", "call us back", "419 person"][i]}"` }] }));
    const incidents = Array.from({ length: 15 }, (_, i) => `${i + 1}. ${["Message to contact calls borrower a thief", "Threat of police arrest", "12 calls after 10pm", "Fee deducted upfront not disclosed", "Automatic loan rollover"][i % 5]}`).join("\n");
    const med = Array.from({ length: 10 }, () => () => callModel({ purpose: "incident_classify", messages: [{ role: "user", content: `Classify each incident into categories (contact_shaming, threat, excessive_contact, fee_disclosure, automatic_loan). Reply JSON array.\n${incidents}` }] }));
    const rules = Array.from({ length: 15 }, (_, i) => `rule-${i + 1}: ${["No contact shaming", "Fees must be disclosed", "No automatic loans", "No threats", "Calls only 8am-8pm"][i % 5]} (applies when ${["contacts messaged", "fees hidden", "loan not requested", "threat made", "night calls"][i % 5]})`).join("\n");
    const case12 = Array.from({ length: 12 }, (_, i) => `I${i + 1}: ${["Contact told borrower is a thief", "Threat: police will arrest", "Night calls 11pm", "Hidden fee 1500"][i % 4]}`).join("\n");
    const hard = Array.from({ length: 5 }, () => () => callModel({ purpose: "rule_match", messages: [{ role: "user", content: `Match each incident to rules from this library only, with a one-sentence reason each. JSON.\nRULES:\n${rules}\nINCIDENTS:\n${case12}` }] }));
    const E = await pool(5, easy), M = await pool(5, med), H = await pool(5, hard);
    const g = (x: typeof E) => ({ models: tally(x.map(r => r.model)), p50_ms: Math.round(pct(x.map(r => r.log.latency_ms), 0.5)), tokens_out_mean: Math.round(x.reduce((a, r) => a + r.log.tokens_out, 0) / x.length) });
    out.routing = { easy: g(E), medium: g(M), hard: g(H) }; console.log("routing", JSON.stringify(out.routing, null, 1)); save();
  }

  if (want("conc")) {
    const files = Object.values(SHOTS).map(s => s.file);
    const res: Record<string, unknown> = {};
    for (const c of [6, 12, 24]) {
      const t0 = performance.now();
      const rs = await pool(c, Array.from({ length: 60 }, (_, i) => () => readOnce(files[i % 3])));
      const lat = rs.map(r => r.log.latency_ms);
      res[`c${c}`] = { total_s: +((performance.now() - t0) / 1000).toFixed(1), p50_ms: Math.round(pct(lat, 0.5)), p95_ms: Math.round(pct(lat, 0.95)), error_rate: +(rs.filter(r => !r.data).length / 60).toFixed(3), models: tally(rs.map(r => r.model)), errs: tally(rs.filter(r => r.error).map(r => r.error!.slice(0, 80))) };
      console.log("conc", c, res[`c${c}`]);
    }
    out.concurrency = res; save();
  }

  if (want("pdf")) {
    const b = await chromium.launch(); const pg = await b.newPage();
    const imgs = Object.values(SHOTS).map(s => dataUrl(s.file));
    const pages = Array.from({ length: 10 }, (_, i) => `<section style="page-break-after:always;font-family:Inter,Arial"><h2>Evidence ${i + 1}</h2><img src="${imgs[i % 3]}" style="width:300px"><p>SHA-256 placeholder</p></section>`).join("");
    const t0 = performance.now();
    await pg.setContent(`<html><body>${pages}</body></html>`);
    await pg.pdf({ path: "fixtures/spike/pack.pdf", format: "A4" });
    out.pdf = { playwright_ms: Math.round(performance.now() - t0) };
    await b.close(); console.log("pdf", out.pdf); save();
  }

  out.log_totals = { calls: callLog.length, failed: callLog.filter(l => !l.ok).length, models: tally(callLog.map(l => l.model)) };
  save();
}
main().catch(e => { console.error(e); process.exit(1); });
