import "dotenv/config";
import { readFileSync } from "node:fs";
import { setLibraryForTesting, listRules } from "../lib/rules.ts";
import { POST } from "../app/api/ask/route.ts";
import { askQuestion } from "../lib/ask.ts";
import { trueCost } from "../lib/cost.ts";
import { deadlines } from "../lib/deadlines.ts";
setLibraryForTesting(JSON.parse(readFileSync("rules/rules.json", "utf8")));
const rules = listRules();
const hit = (id: string) => ({ rule: rules.find((r) => r.id === id)!, reason: "x" });
const view: any = {
  events: [{ at: "2026-12-10T08:20" }, { at: "2026-12-15T17:25" }],
  counts: { messages: 16, calls: 63, distinctContactsReached: 9, outsideHoursEvents: 34, daysSpan: 6 },
  incidents: [
    { id: "a", type: "message", sender: "0805 111 2233", at: "2026-12-10T08:20", to_contact: true, recipient: "Eze", text: "Chidi is a thief", classification: { categories: ["contact_shaming"], severity: "high", summary: "A message told a contact the borrower is a thief." }, hits: [hit("deon-21a")] },
    { id: "b", type: "message", sender: "0805 111 2233", at: "2026-12-11T10:00", to_contact: false, recipient: null, text: "Police will arrest you", classification: { categories: ["threat", "false_claim"], severity: "high", summary: "Message told the borrower police will arrest them." }, hits: [] },
  ],
  cost: { confirmed: true, result: trueCost({ received: 8500, applied: 10000, repayments: [13000], days: 7 }) },
  caseHits: [hit("deon-25-4")], register: { kind: "not_found", message: "Not found on the FCCPC register as of 16 Dec 2026." }, complaint: deadlines("2026-12-16T09:00:00"),
};
const ctx: any = { view, form: { app: "Kobo Bridge", company: "", loanDate: "2026-12-12", complainedOn: "2026-12-16" }, rules };
const post = async (_p: string, body: unknown) => (await POST(new Request("http://l", { method: "POST", body: JSON.stringify(body) }))).json();
// Real calls: the same questions in Nigerian languages. Usage: pnpm exec tsx scripts/ask-lang-try.mts
const Qs: [string, any][] = [
  ["Dem fit call my oga for work?", "auto"],
  ["Abeg, make I no pay again?", "auto"],
  ["Can they message my contacts?", "yo"],
  ["Can they message my contacts?", "ig"],
  ["Can they message my contacts?", "ha"],
  ["When can I write to the FCCPC?", "pcm"],
  ["Na criminal dem be?", "pcm"],
];
for (const [q, lang] of Qs) {
  const t = Date.now();
  const r = await askQuestion(q, ctx, post, undefined, lang);
  console.log(`\nQ [${lang}]: ${q}  (${Date.now() - t} ms${r.guard ? ", guard: " + r.guard : ""})\nA (${r.language}): ${r.answer}\nEN: ${r.answerEn}\n   rules: ${r.rules.join(", ") || "-"} | noRule: ${r.noRule}`);
}
