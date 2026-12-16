import { describe, it, expect } from "vitest";
import { deriveView, initialTerms, costFromTerms } from "../lib/view";
import { maskContact, pct, fmtWhen, ngn } from "../lib/format";
import { setLibraryForTesting } from "../lib/rules";
import { buildTimeline, computeCounts, type Reading } from "../lib/timeline";
import { buildIncidents } from "../lib/incidents";
import type { CaseResult } from "../lib/pipeline";

setLibraryForTesting([{ id: "deon-17a", title: "Costs", source: "s", section: "Reg. 17(a)", quote: "q", url: "https://x", applies_when: "w", verified_by: "T", verified_on: "2026-12-16" }]);

const reading = (o: Partial<Reading>): Reading => ({ id: "r" + Math.random(), hash: "h" + Math.random(), kind: "message", sender: "0803 555 0142", recipient: null, recipient_is_contact: true, datetime: "12 Dec 2026, 9:41 PM", text: "pay now " + Math.random(), calls: [], amounts_ngn: [], confidence: 1, ...o });
function result(readings: Reading[]): CaseResult {
  const { events, duplicates } = buildTimeline(readings);
  const incidents = buildIncidents(events).map((i) => ({ ...i, classification: { id: i.id, categories: ["contact_shaming" as const], severity: "high" as const, summary: "s" } }));
  return {
    readings, failures: [], events, duplicates, numberRepairs: [], incidents, sources: Object.fromEntries(incidents.map((i) => [i.id, [i.id.split(":")[0]]])), unclassified: [],
    counts: computeCounts(events), matches: [{ incident_ids: [incidents[0].id], rule_id: "deon-17a", reason: "may apply" }], droppedMatches: [], caseRules: [], register: null,
    terms: { amount_applied: 10000, amount_received: 8500, total_repayable: 13000, instalments: [], due_dates: ["19 Dec 2026"], fees_shown: [], late_fees_seen: null, confidence: 1 },
    cost: null, elapsedMs: 1, logs: [],
  };
}
const base = (r: CaseResult) => ({ result: r, overrides: {}, terms: initialTerms(r, "2026-12-12"), feesShown: null, complainedOn: null, registerOverride: null });

describe("deriveView", () => {
  it("applies recipient overrides so unnamed contacts can be counted", () => {
    const r = result([reading({}), reading({ datetime: "13 Dec 2026, 9:41 PM" })]);
    expect(deriveView(base(r)).counts.distinctContactsReached).toBe(0);
    const [a, b] = r.events;
    const v = deriveView({ ...base(r), overrides: { [a.id]: { recipient: "Ada" }, [b.id]: { recipient: "Ben" } } });
    expect(v.counts.distinctContactsReached).toBe(2);
    expect(v.counts.unnamedContactMessages).toBe(0);
  });
  it("applies date overrides to undated events", () => {
    const r = result([reading({ datetime: null })]);
    expect(deriveView(base(r)).counts.undatedEvents).toBe(1);
    const v = deriveView({ ...base(r), overrides: { [r.events[0].id]: { at: "2026-12-14T10:00" } } });
    expect(v.counts.undatedEvents).toBe(0);
    expect(v.counts.messagesPerDay).toEqual({ "2026-12-14": 1 });
  });
  it("attaches model-matched rules per incident and ignores rules that are not loaded", () => {
    const r = result([reading({})]);
    r.matches.push({ incident_ids: [r.incidents[0].id], rule_id: "not-loaded", reason: "x" });
    const v = deriveView(base(r));
    expect(v.incidents[0].hits.map((h) => h.rule.id)).toEqual(["deon-17a"]);
  });
  it("adds the fee-disclosure rule only when the user says fees were not shown", () => {
    const r = result([reading({})]);
    expect(deriveView({ ...base(r), feesShown: "yes" }).caseHits).toEqual([]);
    expect(deriveView({ ...base(r), feesShown: "no" }).caseHits.map((h) => h.rule.id)).toEqual(["deon-17a"]);
  });
  it("computes cost from the confirmed terms, and recomputes when the user edits them", () => {
    const r = result([reading({})]);
    const t = initialTerms(r, "2026-12-12")!;
    expect(t).toMatchObject({ received: 8500, total: 13000, dueDate: "2026-12-19", confirmed: false });
    const v = deriveView({ ...base(r), terms: t });
    expect(v.cost?.confirmed).toBe(false);
    expect(v.cost?.result.ok && v.cost.result.cost).toBe(4500);
    const edited = costFromTerms({ ...t, received: 9000 });
    expect(edited.ok && edited.cost).toBe(4000);
  });
  it("reports no cost when the loan date is missing", () => {
    const r = result([reading({})]);
    const v = deriveView({ ...base(r), terms: initialTerms(r, undefined) });
    expect(v.cost?.result.ok).toBe(false);
  });
  it("computes the complaint clock when a first complaint date is given", () => {
    const r = result([reading({})]);
    const v = deriveView({ ...base(r), complainedOn: "2026-12-16" });
    expect(v.complaint?.earliestEscalation.conservative.getDate()).toBe(30);
  });
});

describe("format", () => {
  it("masks phone numbers to the last 3 digits and leaves names", () => {
    expect(maskContact("0805 111 2233", true)).toBe("••••••••233");
    expect(maskContact("0805 111 2233", false)).toBe("0805 111 2233");
    expect(maskContact("Mrs Okafor", true)).toBe("Mrs Okafor");
    expect(maskContact(null, true)).toBeNull();
  });
  it("caps huge percentages", () => {
    expect(pct(27.605)).toBe("2,761%");
    expect(pct(4e9)).toBe("over 1,000,000%");
  });
  it("formats dates and naira", () => {
    expect(fmtWhen("2026-12-12T21:41")).toBe("12 Dec 2026, 9:41 PM");
    expect(fmtWhen("2026-12-12T00:05")).toBe("12 Dec 2026, 12:05 AM");
    expect(fmtWhen("2026-12-12")).toBe("12 Dec 2026");
    expect(fmtWhen(null)).toBe("Date unclear");
    expect(ngn(13000)).toBe("₦13,000");
  });
});
