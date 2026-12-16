import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { setLibraryForTesting, listRules } from "../lib/rules.ts";
import { EvidencePack, registerFonts } from "../lib/pdf/EvidencePack.tsx";
import { buildPackData } from "../lib/pdf/data.ts";
import { trueCost } from "../lib/cost.ts";
setLibraryForTesting(JSON.parse(readFileSync("rules/rules.json", "utf8")));
registerFonts("public/fonts");
const rules = listRules();
const files = readdirSync("public/sample-case").filter((f) => f.endsWith(".png")).slice(0, 8);
const shots = files.map((f, i) => ({ id: `img-${i}`, name: f, dataUrl: "data:image/png;base64," + readFileSync("public/sample-case/" + f).toString("base64"), hash: "ab".repeat(32), status: "ok", readAt: new Date().toISOString() }));
const hit = (id: string) => ({ rule: rules.find((r) => r.id === id)!, reason: "The messages went to people in the borrower's contacts." });
const view: any = {
  events: [], counts: { messages: 16, calls: 63, distinctContactsReached: 9, outsideHoursEvents: 34, daysSpan: 6 },
  incidents: [
    { id: "a", type: "message", sender: "0805 111 2233", at: "2026-12-10T08:20", to_contact: true, recipient: "0803 555 0101", text: "Chidi is a thief, tell him to pay ₦13,000 today.", classification: { categories: ["contact_shaming"], severity: "high", summary: "A message told a contact the borrower is a thief." }, sourceIds: ["img-0"], hits: [hit("deon-21a")] },
    { id: "b", type: "call_group", sender: "0805 111 2233", at: "2026-12-11T22:10", to_contact: false, recipient: null, text: "9 calls", classification: { categories: ["excessive_contact"], severity: "medium", summary: "9 calls in one evening, 6 after 10pm." }, sourceIds: ["img-1"], hits: [] },
  ],
  cost: { confirmed: true, result: trueCost({ received: 8500, applied: 10000, repayments: [13000], days: 7 }) },
  caseHits: [hit("ndpa-lawful-basis")], register: { kind: "not_found", message: "Not found on the FCCPC register as of 16 Dec 2026. The FCCPC advises caution with lenders not on its current list." },
  complaint: null,
};
const d = buildPackData({ shots, form: { app: "Kobo Bridge (sample)", company: "" }, maskContacts: true, feesShown: "no" } as any, view);
const buf = await renderToBuffer(createElement(EvidencePack, { d }) as any);
writeFileSync(process.argv[2] ?? "/tmp/pack.pdf", buf);
console.log("bytes", buf.length);
