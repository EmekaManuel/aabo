import type { View } from "../view";
import type { State } from "../store";
import { fmtDate, fmtDateTime, fmtWhen, maskContact, ngn, pct, CATEGORY_LABEL } from "../format";
import { RULES_CHECKED_ON, STATUS_LINES, DISCLAIMER, OWE_LINE } from "../status";

export interface PackShot { n: number; name: string; hash: string; readAt: string; dataUrl: string }
export interface PackIncident { n: number; when: string; kind: string; summary: string; categories: string[]; severity: string; to: string | null; from: string | null; text: string | null; shots: number[]; chatLines: number[]; rules: string[] }
export interface PackRule { id: string; section: string; title: string; source: string; quote: string; url: string; verifiedOn: string; verifiedBy: string; reasons: string[] }
export interface PackData {
  generated: string; app: string; company: string; masked: boolean;
  big: { label: string; value: string; sub?: string }[];
  statusLines: string[]; rulesChecked: string; register: string;
  cost: { rows: { label: string; formula: string; value: string }[]; compound: string; note?: string; confirmed: boolean; feesShown: string | null } | null;
  deadlines: { label: string; value: string }[];
  incidents: PackIncident[]; rules: PackRule[]; shots: PackShot[];
  disclaimer: string; oweLine: string;
  /** Tamper evidence: fingerprint of every original file's SHA-256, and where to check it. */
  seal: { fingerprint: string; keywords: string; verifyUrl: string; fileCount: number } | null;
  chat: { name: string; hash: string; agent: string; lines: number } | null;
}
export interface Seal { fingerprint: string; keywords: string; verifyUrl: string; fileCount: number }

export function buildPackData(app: Pick<State, "shots" | "form" | "maskContacts" | "feesShown"> & Partial<Pick<State, "chat">>, v: View, now = new Date(), seal: Seal | null = null): PackData {
  const mask = app.maskContacts;
  const shots: PackShot[] = app.shots.filter((s) => s.dataUrl && s.status !== "unsupported").map((s, i) => ({ n: i + 1, name: s.name, hash: s.hash, readAt: s.readAt ? fmtDateTime(new Date(s.readAt)) : "not read", dataUrl: s.dataUrl }));
  const nOf = new Map(app.shots.filter((s) => s.dataUrl && s.status !== "unsupported").map((s, i) => [s.id, i + 1]));
  const c = v.cost?.result;
  const reg = v.register?.message ?? "The register has not been checked.";
  const ruleMap = new Map<string, PackRule>();
  const addRule = (id: string, h: { rule: any; reason: string }) => {
    const r = h.rule;
    const e: PackRule = ruleMap.get(id) ?? { id, section: r.section, title: r.title, source: r.source, quote: r.quote, url: r.url, verifiedOn: r.verified_on, verifiedBy: r.verified_by, reasons: [] as string[] };
    if (!e.reasons.includes(h.reason)) e.reasons.push(h.reason);
    ruleMap.set(id, e);
  };
  v.incidents.forEach((i) => i.hits.forEach((h) => addRule(h.rule.id, h)));
  v.caseHits.forEach((h) => addRule(h.rule.id, h));
  const incidents: PackIncident[] = v.incidents.map((i, k) => ({
    n: k + 1, when: fmtWhen(i.at), kind: i.type === "message" ? (i.to_contact ? "Message to a contact" : "Message to you") : "Calls",
    summary: i.classification?.summary ?? i.text.slice(0, 160), categories: (i.classification?.categories ?? []).map((x) => CATEGORY_LABEL[x] ?? x), severity: i.classification?.severity ?? "",
    to: i.type === "message" && i.to_contact ? (i.recipient ? maskContact(i.recipient, mask) : "someone in your contacts") : null,
    from: i.sender ? maskContact(i.sender, false) : null, text: i.type === "message" ? i.text : null,
    shots: [...new Set(i.sourceIds.map((s) => nOf.get(s)).filter((x): x is number => !!x))].sort((a, b) => a - b),
    chatLines: i.sourceIds.filter((s) => s.startsWith("chat-")).map((s) => +s.slice(5)), rules: i.hits.map((h) => h.rule.section),
  }));
  const big = [
    { label: "Incidents", value: String(v.incidents.length), sub: `${v.counts.messages} messages, ${v.counts.calls} calls` },
    { label: "Contacts reached", value: String(v.counts.distinctContactsReached), sub: "different people" },
    { label: "Days of harassment", value: String(v.counts.daysSpan), sub: v.counts.outsideHoursEvents ? `${v.counts.outsideHoursEvents} contacts before 8am or after 8pm` : undefined },
    { label: "True cost a year", value: c?.ok && v.cost?.confirmed ? pct(c.simpleAnnual) : "Not confirmed", sub: c?.ok && v.cost?.confirmed ? "simple rate" : undefined },
  ];
  const d = v.complaint;
  return {
    generated: fmtDateTime(now), app: app.form.app, company: app.form.company, masked: mask, big, statusLines: STATUS_LINES, rulesChecked: fmtWhen(RULES_CHECKED_ON), register: reg,
    cost: c?.ok ? { rows: c.steps, compound: `${pct(c.compoundAnnual)} if this loan were rolled over all year`, note: c.note, confirmed: !!v.cost?.confirmed, feesShown: app.feesShown } : null,
    deadlines: d ? [
      { label: "First complaint to the lender", value: fmtDate(d.complaintAt) },
      { label: "Reg. 22(d): lender to resolve within 24 hours, or state a time of at most 48 hours", value: fmtDate(d.regulations.maxBy48h) },
      { label: "Guidelines paras 43 to 45: written notice and resolution within 14 days", value: fmtDate(d.guidelines.fullyResolvedBy14d) },
      { label: "Earliest date to write to the FCCPC (later of the two)", value: fmtDate(d.earliestEscalation.conservative) },
    ] : [],
    incidents, rules: [...ruleMap.values()], shots, disclaimer: DISCLAIMER, oweLine: OWE_LINE, seal,
    chat: app.chat?.agent ? { name: app.chat.fileName, hash: app.chat.hash, agent: app.chat.agent, lines: app.chat.parsed.messages.filter((m) => m.author === app.chat!.agent).length } : null,
  };
}
export { ngn };
