import { computeCounts, parseWallTime, type Counts, type TimelineEvent } from "./timeline";
import { trueCost, daysBetween, type CostResult } from "./cost";
import { getRule, type Rule } from "./rules";
import { deadlines, type Deadlines } from "./deadlines";
import type { CaseResult, Incident } from "./pipeline";
import type { RegisterResult } from "./register";

export interface Override { recipient?: string; at?: string }
export interface TermsState { applied: number | null; received: number | null; total: number | null; loanDate: string; dueDate: string; confirmed: boolean }
export interface ViewInput {
  result: CaseResult;
  overrides: Record<string, Override>;
  terms: TermsState | null;
  feesShown: "yes" | "no" | null;
  complainedOn: string | null; // YYYY-MM-DD
  registerOverride: RegisterResult | null;
}
export interface RuleHit { rule: Rule; reason: string }
export interface ViewIncident extends Incident { recipient: string | null; sourceIds: string[]; hits: RuleHit[] }
export interface View {
  events: TimelineEvent[];
  counts: Counts;
  incidents: ViewIncident[];
  cost: { result: CostResult; confirmed: boolean } | null;
  caseHits: RuleHit[];
  register: RegisterResult | null;
  complaint: Deadlines | null;
}

export function initialTerms(result: CaseResult, loanDate: string | undefined): TermsState | null {
  const t = result.terms;
  if (!t) return null;
  const total = t.instalments.length ? t.instalments.reduce((a, b) => a + b, 0) : t.total_repayable;
  const due = t.due_dates.map(parseWallTime).filter((d): d is string => !!d).sort().pop();
  return { applied: t.amount_applied, received: t.amount_received, total, loanDate: loanDate ?? "", dueDate: due ? due.slice(0, 10) : "", confirmed: false };
}

export function costFromTerms(t: TermsState): CostResult {
  const days = t.loanDate && t.dueDate ? daysBetween(t.loanDate, t.dueDate) : NaN;
  return trueCost({ applied: t.applied ?? undefined, received: t.received ?? undefined, repayments: t.total ? [t.total] : [], days });
}

const hit = (rule_id: string, reason: string): RuleHit | null => { const rule = getRule(rule_id); return rule ? { rule, reason } : null; };

export function deriveView(i: ViewInput): View {
  const r = i.result;
  const events = r.events.map((e) => {
    const o = i.overrides[e.id];
    return o ? { ...e, recipient: o.recipient ?? e.recipient, at: o.at ?? e.at } : e;
  });
  const counts = computeCounts(events);
  const evById = new Map(events.map((e) => [e.id, e]));

  const incidents: ViewIncident[] = r.incidents.map((inc) => {
    const ev = evById.get(inc.id);
    const hits: RuleHit[] = [];
    for (const m of r.matches) if (m.incident_ids.includes(inc.id)) { const h = hit(m.rule_id, m.reason); if (h && !hits.some((x) => x.rule.id === h.rule.id)) hits.push(h); }
    return { ...inc, at: ev ? ev.at : inc.at, recipient: ev ? ev.recipient : null, sourceIds: r.sources[inc.id] ?? [], hits };
  }).sort((a, b) => (a.at && b.at ? a.at.localeCompare(b.at) : a.at ? -1 : b.at ? 1 : 0));

  const caseHits = r.caseRules.map((c) => hit(c.rule_id, c.reason)).filter((h): h is RuleHit => !!h);
  if (i.feesShown === "no") {
    const h = hit("deon-17a", "You told us the fees were not shown before you borrowed. The Regulations say terms and fees must be fully disclosed before the transaction, in simple English. This may apply.");
    if (h) caseHits.push(h);
  }

  let cost: View["cost"] = null;
  if (i.terms) cost = { result: costFromTerms(i.terms), confirmed: i.terms.confirmed };

  let complaint: Deadlines | null = null;
  if (i.complainedOn) { try { complaint = deadlines(i.complainedOn + "T09:00:00"); } catch { complaint = null; } }

  return { events, counts, incidents, cost, caseHits, register: i.registerOverride ?? r.register, complaint };
}
