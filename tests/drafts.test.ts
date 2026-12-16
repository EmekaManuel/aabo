import { describe, it, expect } from "vitest";
import { buildValues, validateDraftText, fill, templateDraft, factsFor, REQUIRED, citeKey, CONTACTS_FALLBACK, PLACEHOLDER_DOC, allowedFor } from "../lib/drafts";
import type { View } from "../lib/view";
import type { Rule } from "../lib/rules";

const rule = (id: string, section: string, quote: string): Rule => ({ id, title: id, source: "DEON Consumer Lending Regulations 2025", section, quote, url: "https://x", applies_when: "w", verified_by: "T", verified_on: "2026-12-16" });
const rules = [rule("deon-22", "Reg. 22(d)", "resolved within 24 hours"), rule("deon-guidelines-43-45", "Paras 43 to 45", "first lodge the complaint"), rule("deon-26", "Reg. 26", "seek redress"), rule("ndpa-complaint", "s. 46(1)", "lodge a complaint")];
const view = {
  events: [{ at: "2026-12-10T08:20" }, { at: "2026-12-15T17:25" }],
  counts: { messages: 16, calls: 63, distinctContactsReached: 9, outsideHoursEvents: 34, daysSpan: 6 },
  incidents: [{ classification: { categories: ["contact_shaming", "threat"] } }, { classification: { categories: ["excessive_contact"] } }],
  cost: { confirmed: true, result: { ok: true, received: 8500, totalRepay: 13000, cost: 4500, days: 7, simpleAnnual: 27.6, upfrontDeducted: 1500 } },
  register: { kind: "not_found", message: "Not found on the FCCPC register as of 16 Dec 2026." },
  complaint: { earliestEscalation: { conservative: new Date("2026-12-30T09:00:00") } },
} as unknown as View;
const ctx = { view, form: { app: "Kobo Bridge", company: "Kobo Bridge Limited", state: "Lagos", complainedOn: "2026-12-16", loanDate: "2026-12-12" }, rules, today: new Date("2026-12-16T10:00:00") };

describe("placeholder values", () => {
  const v = buildValues(ctx);
  it("fills numbers, dates and money from code", () => {
    expect(v).toMatchObject({ INCIDENT_COUNT: "2 incidents", MESSAGE_COUNT: "16 messages", CALL_COUNT: "63 calls", CONTACTS_REACHED: "9 different people", DAYS_SPAN: "6 days", NIGHT_CONTACTS: "34 calls or messages", FIRST_DATE: "10 Dec 2026", LAST_DATE: "15 Dec 2026", RECEIVED: "₦8,500", TOTAL_REPAY: "₦13,000", LOAN_DAYS: "7 days", UPFRONT: "₦1,500", ESCALATION_DATE: "30 Dec 2026", COMPLAINT_DATE: "16 Dec 2026" });
    expect(v.TRUE_ANNUAL).toBe("2,760%");
  });
  it("adds citations only for loaded rules", () => {
    expect(v["CITE:deon-22"]).toBe("DEON Consumer Lending Regulations 2025, Reg. 22(d)");
    expect(v["CITE:deon-27"]).toBeUndefined();
  });
  it("leaves out cost placeholders until the terms are confirmed", () => {
    const unconfirmed = buildValues({ ...ctx, view: { ...view, cost: { ...view.cost!, confirmed: false } } as View });
    expect(unconfirmed.TRUE_ANNUAL).toBeUndefined();
    expect(unconfirmed.RECEIVED).toBeUndefined();
  });
  it("uses bracketed prompts for things only the writer knows", () => {
    expect(v.YOUR_NAME).toBe("[your full name]");
    expect(buildValues({ ...ctx, form: { ...ctx.form, complainedOn: "" } }).COMPLAINT_DATE).toMatch(/^\[/);
  });
});

describe("draft validation", () => {
  const allowed = new Set([...Object.keys(PLACEHOLDER_DOC), citeKey("deon-22")]);
  const good = "Dear team, I am writing about {{APP_NAME}}. There were {{INCIDENT_COUNT}} incidents, as the rules allow {{CITE:deon-22}}. {{YOUR_NAME}}";
  it("accepts text whose numbers all come from placeholders", () => expect(validateDraftText(good, allowed, ["INCIDENT_COUNT"])).toEqual([]));
  it("rejects a digit outside a placeholder", () => {
    expect(validateDraftText(good.replace("{{INCIDENT_COUNT}}", "12"), allowed)[0]).toMatch(/digit appears outside/);
    expect(validateDraftText(good + " See section 22(d).", allowed).join(" ")).toMatch(/digit/);
  });
  it("rejects unknown placeholders and unmatched braces", () => {
    expect(validateDraftText(good + " {{MADE_UP}}", allowed).join()).toMatch(/unknown placeholder/);
    expect(validateDraftText(good + " {{APP_NAME", allowed).join()).toMatch(/malformed/);
    expect(validateDraftText(good + " {{CITE:deon-99}}", allowed).join()).toMatch(/unknown placeholder/);
  });
  it("rejects missing required placeholders", () => expect(validateDraftText(good, allowed, ["COMPLAINT_DATE"]).join()).toMatch(/missing required/));
  it("rejects illegal, criminal and fraud wording", () => {
    for (const w of ["illegal", "criminal", "fraudster", "scam", "unlawful"]) expect(validateDraftText(good + ` They are ${w}.`, allowed).join()).toMatch(/forbidden word/);
  });
  it("rejects very short text", () => expect(validateDraftText("Hi", allowed).join()).toMatch(/too short/));
});

describe("fill and templates", () => {
  const v = buildValues(ctx);
  it("substitutes placeholders", () => expect(fill("{{APP_NAME}} sent {{MESSAGE_COUNT}}", v)).toBe("Kobo Bridge sent 16 messages"));
  it("marks an unfilled placeholder instead of leaving braces", () => expect(fill("{{NOPE}}", v)).toBe("[NOPE]"));
  for (const kind of ["lender", "fccpc", "ndpc"] as const) {
    it(`${kind} template is complete and never says illegal/criminal`, () => {
      const d = templateDraft(kind, v);
      expect(d.body).toContain("Kobo Bridge");
      expect(d.body).toContain(v.YOUR_NAME);
      expect(d.body).not.toMatch(/\{\{|illegal|criminal|fraud/i);
    });
  }
  it("the lender template states the complaint is about collection, not a claim of owing nothing", () => {
    expect(templateDraft("lender", v).body).toMatch(/not a claim that I owe nothing/);
  });
  it("the FCCPC template shows the complaint date", () => expect(templateDraft("fccpc", v).body).toContain("16 Dec 2026"));
  it("the contacts fallback has no digits and no accusations", () => {
    for (const t of [CONTACTS_FALLBACK.english, CONTACTS_FALLBACK.pidgin]) expect(validateDraftText(t, new Set())).toEqual([]);
  });
});

describe("what each letter may cite", () => {
  const v = buildValues(ctx);
  const all = [...rules, rule("deon-19h", "Reg. 19(h)", "q"), rule("deon-27", "Reg. 27(1)", "q"), rule("ndpa-lawful-basis", "s. 25(1)(a)", "q")];
  it("offers process rules plus matched rules that fit, and never rules that did not match", () => {
    const a = allowedFor("lender", buildValues({ ...ctx, rules: all }), all, ["ndpa-lawful-basis"]);
    expect(Object.keys(a)).toEqual(expect.arrayContaining(["CITE:deon-22", "CITE:deon-guidelines-43-45", "CITE:ndpa-lawful-basis", "QUOTE:deon-22"]));
    expect(a["CITE:deon-19h"]).toBeUndefined(); // loaded, but not matched in this case
    expect(a["CITE:deon-26"]).toBeUndefined(); // belongs to the FCCPC letter
  });
  it("never offers the sanctions rule to a complaint letter", () => {
    expect(allowedFor("fccpc", buildValues({ ...ctx, rules: all }), all, ["deon-27", "deon-19h"])["CITE:deon-27"]).toBeUndefined();
  });
  it("only offers placeholders that have a value", () => {
    const a = allowedFor("lender", buildValues({ ...ctx, view: { ...view, cost: { ...view.cost!, confirmed: false } } as View }), rules, []);
    expect(a.TRUE_ANNUAL).toBeUndefined();
    expect(a.INCIDENT_COUNT).toBeDefined();
  });
  it("the contacts message gets almost no placeholders", () => {
    expect(Object.keys(allowedFor("contacts", v, rules, ["deon-21a"])).sort()).toEqual(["FCCPC_EMAIL", "YOUR_NAME"]);
  });
  it("handles singular nouns and a stop after a closing quote", () => {
    const one = buildValues({ ...ctx, view: { ...view, counts: { ...view.counts, messages: 1, daysSpan: 1, distinctContactsReached: 1 }, incidents: [view.incidents[0]] } as View });
    expect(one).toMatchObject({ MESSAGE_COUNT: "1 message", DAYS_SPAN: "1 day", CONTACTS_REACHED: "1 different person", INCIDENT_COUNT: "1 incident" });
    expect(fill('says "{{QUOTE:x}}".', { "QUOTE:x": "the words." })).toBe('says "the words."');
  });
  it("collapses a double full stop from a filled sentence", () => {
    expect(fill("{{REGISTER_STATEMENT}}. Next.", { REGISTER_STATEMENT: "Not found on the list." })).toBe("Not found on the list. Next.");
  });
});

describe("facts and requirements", () => {
  it("derives plain-language facts without names or numbers", () => {
    const f = factsFor(view).join(" ");
    expect(f).toMatch(/people in the borrower's contacts/);
    expect(f).toMatch(/not found on the FCCPC register/);
    expect(f).not.toMatch(/\d/);
  });
  it("requires citations only for rules that are loaded", () => {
    expect(REQUIRED.lender(new Set(["deon-22"]))).toContain("CITE:deon-22");
    expect(REQUIRED.lender(new Set())).not.toContain("CITE:deon-22");
  });
});

import { citation } from "../lib/drafts";
describe("citation", () => {
  it("does not repeat a section the source already names", () => {
    expect(citation({ source: "DEON Consumer Lending Regulations 2025, Schedule 1 Form 001 (item 15)", section: "Schedule 1, Form 001, item 15" })).toBe("DEON Consumer Lending Regulations 2025, Schedule 1 Form 001 (item 15)");
    expect(citation({ source: "DEON Consumer Lending Regulations 2025", section: "Reg. 22(d)" })).toBe("DEON Consumer Lending Regulations 2025, Reg. 22(d)");
  });
});
