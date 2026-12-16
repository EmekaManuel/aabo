import type OpenAI from "openai";
import type { View } from "./view";
import type { Rule } from "./rules";
import { maskContact, fmtDate, fmtWhen } from "./format";

export interface AskContext {
  view: View;
  form: { app: string; company: string; loanDate: string; complainedOn: string };
  rules: Rule[]; // verified rules only
}

export const TOOL_DEFS: OpenAI.Chat.ChatCompletionTool[] = [
  { type: "function", function: { name: "get_case_summary", description: "Overall facts about the user's case: counts, dates, register result, which rules matched.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "list_incidents", description: "List incidents in the case, optionally only one category.", parameters: { type: "object", properties: { category: { type: "string", enum: ["contact_shaming", "threat", "abusive_language", "excessive_contact", "false_claim", "data_misuse", "fee_disclosure", "automatic_loan", "other"] } } } } },
  { type: "function", function: { name: "get_rule", description: "Get one rule from the verified rule library by id: title, source, section, exact quote, when it applies.", parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } } },
  { type: "function", function: { name: "get_cost", description: "The true cost of the loan, if the loan terms were confirmed.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "get_deadlines", description: "Complaint deadlines and the earliest date to write to the FCCPC, if the user said when they first complained to the lender.", parameters: { type: "object", properties: {} } } },
];

export function runTool(name: string, args: Record<string, unknown>, ctx: AskContext): unknown {
  const { view: v, rules } = ctx;
  switch (name) {
    case "get_case_summary": {
      const cats: Record<string, number> = {};
      for (const i of v.incidents) for (const c of i.classification?.categories ?? []) cats[c] = (cats[c] ?? 0) + 1;
      const days = v.events.map((e) => e.at).filter((a): a is string => !!a).map((a) => a.slice(0, 10)).sort();
      const matched = new Set([...v.incidents.flatMap((i) => i.hits.map((h) => h.rule.id)), ...v.caseHits.map((h) => h.rule.id)]);
      return {
        app: ctx.form.app || null, company: ctx.form.company || null,
        incidents: v.incidents.length, messages: v.counts.messages, calls: v.counts.calls, distinct_contacts_messaged: v.counts.distinctContactsReached,
        days_of_contact: v.counts.daysSpan, calls_or_messages_outside_8am_to_8pm: v.counts.outsideHoursEvents,
        first_incident: days[0] ? fmtWhen(days[0]) : null, last_incident: days.length ? fmtWhen(days[days.length - 1]) : null,
        incident_categories: cats, register_result: v.register?.message ?? "not checked",
        rules_that_matched_this_case: [...matched],
      };
    }
    case "list_incidents": {
      const cat = typeof args.category === "string" ? args.category : null;
      return v.incidents
        .filter((i) => !cat || i.classification?.categories.includes(cat as never))
        .slice(0, 40)
        .map((i) => ({ id: i.id, when: fmtWhen(i.at), type: i.type, to: i.type === "message" ? (i.to_contact ? `a contact${i.recipient ? " (" + maskContact(i.recipient, true) + ")" : ""}` : "the borrower") : undefined, categories: i.classification?.categories ?? [], severity: i.classification?.severity, summary: i.classification?.summary ?? i.text.slice(0, 120), rules: i.hits.map((h) => h.rule.id) }));
    }
    case "get_rule": {
      const r = rules.find((x) => x.id === String(args.id));
      return r ? { id: r.id, title: r.title, source: r.source, section: r.section, quote: r.quote, applies_when: r.applies_when } : { error: "No rule with that id exists in the verified library." };
    }
    case "get_cost": {
      const c = v.cost;
      if (!c) return { available: false, reason: "No loan offer was found." };
      if (!c.result.ok) return { available: false, reason: c.result.reason };
      if (!c.confirmed) return { available: false, reason: "The user has not confirmed the loan terms yet." };
      const r = c.result;
      return { available: true, amount_received: r.received, total_to_repay: r.totalRepay, cost: r.cost, days: r.days, taken_off_upfront: r.upfrontDeducted, period_rate_percent: +(r.periodRate * 100).toFixed(1), simple_annual_rate_percent: Math.round(r.simpleAnnual * 100) };
    }
    case "get_deadlines": {
      const d = v.complaint;
      if (!d) return { available: false, reason: "The user has not said when they first complained to the lender." };
      return {
        available: true, first_complaint_to_lender: fmtDate(d.complaintAt),
        regulation_22d: { resolve_within_24h_by: fmtDate(d.regulations.resolveBy24h), at_most_48h_by: fmtDate(d.regulations.maxBy48h) },
        guidelines_43_to_45: { first_response_by: fmtDate(d.guidelines.firstResponseBy48h), fully_resolved_by: fmtDate(d.guidelines.fullyResolvedBy14d) },
        earliest_date_to_write_to_fccpc: fmtDate(d.earliestEscalation.conservative),
      };
    }
    default: return { error: `Unknown tool ${name}` };
  }
}
