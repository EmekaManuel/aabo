import "dotenv/config";
import { POST } from "../app/api/draft/route.ts";
import { buildValues, factsFor, REQUIRED, fill, allowedFor } from "../lib/drafts.ts";
import { setLibraryForTesting, listRules } from "../lib/rules.ts";
import { readFileSync } from "node:fs";
setLibraryForTesting(JSON.parse(readFileSync("rules/rules.json", "utf8")));
const rules = listRules();
const view: any = {
  events: [{ at: "2026-12-10T08:20" }, { at: "2026-12-15T17:25" }],
  counts: { messages: 16, calls: 63, distinctContactsReached: 9, outsideHoursEvents: 34, daysSpan: 6 },
  incidents: [{ classification: { categories: ["contact_shaming", "threat", "abusive_language", "excessive_contact", "data_misuse"] } }],
  cost: { confirmed: true, result: { ok: true, received: 8500, totalRepay: 13000, cost: 4500, days: 7, simpleAnnual: 27.605, upfrontDeducted: 1500 } },
  register: { kind: "not_found", message: "Not found on the FCCPC register as of 16 Dec 2026. The FCCPC advises caution with lenders not on its current list." },
  complaint: { earliestEscalation: { conservative: new Date("2026-12-30T09:00:00") } },
};
const ctx = { view, form: { app: "Kobo Bridge", company: "Kobo Bridge Limited", state: "Lagos", complainedOn: "2026-12-16", loanDate: "2026-12-12" }, rules, today: new Date("2026-12-16T10:00:00") };
const values = buildValues(ctx);
const matched = ["deon-21a", "ndpa-lawful-basis", "ndpa-principles", "deon-form001-contacts", "deon-18a", "deon-25-4"];
const ids = new Set(rules.map((r) => r.id));
const N = +(process.argv[2] ?? 5);
for (const kind of ["lender", "fccpc", "ndpc", "contacts"] as const) {
  let ok = 0, ms: number[] = [], last: any = null, detail = "";
  await Promise.all(Array.from({ length: N }, async () => {
    const t = Date.now();
    const r = await (await POST(new Request("http://l", { method: "POST", body: JSON.stringify({ kind, allowed: allowedFor(kind, values, rules, matched), required: REQUIRED[kind](ids), facts: factsFor(view) }) }))).json();
    ms.push(Date.now() - t);
    if (r.ok) { ok++; last = r.data; } else detail = r.detail ?? "";
  }));
  console.log(`\n== ${kind}: ${ok}/${N} passed validation, p50 ${ms.sort((a, b) => a - b)[Math.floor(N / 2)]} ms ${detail ? "| last failure: " + detail.slice(0, 200) : ""}`);
  if (last && kind !== "contacts") console.log("SUBJECT:", fill(last.subject, values), "\n" + fill(last.body, values));
  if (last && kind === "contacts") console.log("EN:", fill(last.english, values), "\nPCM:", fill(last.pidgin, values));
}
