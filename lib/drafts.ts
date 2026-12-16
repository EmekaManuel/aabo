import { fmtDate, fmtWhen, ngn, pct } from "./format";
import type { View } from "./view";
import type { Rule } from "./rules";
import { FCCPC_EMAIL } from "./contacts";

export type DraftKind = "lender" | "fccpc" | "ndpc" | "contacts";
export interface Draft { subject: string; body: string }
export interface ContactsDraft { english: string; pidgin: string }

export interface DraftContext {
  view: View;
  form: { app: string; company: string; state: string; complainedOn: string; loanDate?: string };
  rules: Rule[]; // loaded (verified) rules only
  today: Date;
}

/** What each placeholder means. The model sees these descriptions, never the values. */
export const PLACEHOLDER_DOC: Record<string, string> = {
  APP_NAME: "the loan app's name", COMPANY: "the lender company's name", YOUR_NAME: "the writer's full name (left for the writer to fill)",
  YOUR_PHONE: "the writer's phone number (left for the writer to fill)", YOUR_STATE: "the writer's state of residence", TODAY: "today's date",
  FIRST_DATE: "date of the first incident", LAST_DATE: "date of the latest incident", DAYS_SPAN: "how long the contact went on, e.g. \"6 days\" (the unit is included)",
  INCIDENT_COUNT: "number of incidents in the timeline, e.g. \"32 incidents\" (the noun is included, do not add it)", MESSAGE_COUNT: "number of messages, noun included", CALL_COUNT: "number of calls, noun included",
  CONTACTS_REACHED: "how many different people in the borrower's contacts were messaged, e.g. \"9 different people\" (noun included)", NIGHT_CONTACTS: "how many calls or messages came before 8am or after 8pm, noun included",
  LOAN_DATE: "date the money was received", DUE_DATE: "date the loan was due", APPLIED: "amount applied for", RECEIVED: "amount actually received",
  UPFRONT: "amount taken off before the money was paid out", TOTAL_REPAY: "total to repay", COST: "cost of the loan in naira", LOAN_DAYS: "length of the loan, e.g. \"7 days\" (unit included)",
  TRUE_ANNUAL: "the loan's simple annual rate", REGISTER_STATEMENT: "the sentence stating the lender's status on the FCCPC register",
  COMPLAINT_DATE: "date the writer first complained to the lender", ESCALATION_DATE: "earliest date the FCCPC can be written to", FCCPC_EMAIL: "the FCCPC complaints email address",
  EVIDENCE_NOTE: "a sentence saying an evidence pack with screenshots is attached",
};

/** "Source, section", unless the source already names the section (e.g. the Form 001 rule), so nothing is printed twice. */
export function citation(r: Pick<Rule, "source" | "section">): string {
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  return /form 001/i.test(r.source) || norm(r.source).includes(norm(r.section)) ? r.source : `${r.source}, ${r.section}`;
}
export function citeKey(id: string) { return `CITE:${id}`; }
export function quoteKey(id: string) { return `QUOTE:${id}`; }

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const dateOnly = (iso: string) => fmtWhen(iso.slice(0, 10));

export function buildValues(ctx: DraftContext): Record<string, string> {
  const { view: v, form, rules, today } = ctx;
  const val: Record<string, string> = {
    APP_NAME: form.app.trim() || "the loan app", COMPANY: form.company.trim() || form.app.trim() || "the lender",
    YOUR_NAME: "[your full name]", YOUR_PHONE: "[your phone number]", YOUR_STATE: form.state.trim() || "[your state]",
    TODAY: fmtDate(today), INCIDENT_COUNT: plural(v.incidents.length, "incident"), MESSAGE_COUNT: plural(v.counts.messages, "message"), CALL_COUNT: plural(v.counts.calls, "call"),
    CONTACTS_REACHED: plural(v.counts.distinctContactsReached, "different person", "different people"), NIGHT_CONTACTS: plural(v.counts.outsideHoursEvents, "call or message", "calls or messages"), DAYS_SPAN: plural(v.counts.daysSpan, "day"),
    FCCPC_EMAIL, EVIDENCE_NOTE: "I attach an evidence pack with dated screenshots.",
  };
  const dates = v.events.map((e) => e.at).filter((a): a is string => !!a).map((a) => a.slice(0, 10)).sort();
  if (dates.length) { val.FIRST_DATE = dateOnly(dates[0]); val.LAST_DATE = dateOnly(dates[dates.length - 1]); }
  if (v.cost?.confirmed && v.cost.result.ok) {
    const c = v.cost.result;
    Object.assign(val, { RECEIVED: ngn(c.received), TOTAL_REPAY: ngn(c.totalRepay), COST: ngn(c.cost), LOAN_DAYS: plural(c.days, "day"), TRUE_ANNUAL: pct(c.simpleAnnual) });
    if (c.upfrontDeducted != null) val.UPFRONT = ngn(c.upfrontDeducted);
  }
  if (form.loanDate) val.LOAN_DATE = fmtWhen(form.loanDate);
  if (v.register) val.REGISTER_STATEMENT = v.register.message;
  val.COMPLAINT_DATE = form.complainedOn ? fmtWhen(form.complainedOn) : "[the date you complained to the lender]";
  if (v.complaint) val.ESCALATION_DATE = fmtDate(v.complaint.earliestEscalation.conservative);
  for (const r of rules) { val[citeKey(r.id)] = citation(r); val[quoteKey(r.id)] = r.quote; }
  return val;
}

/** Plain-language facts the model may rely on to decide what to write. No names, numbers or dates. */
export function factsFor(v: View): string[] {
  const cats = new Set(v.incidents.flatMap((i) => i.classification?.categories ?? []));
  const f: string[] = [];
  if (cats.has("contact_shaming")) f.push("messages were sent to people in the borrower's contacts about the debt");
  if (cats.has("threat")) f.push("threats were sent to the borrower");
  if (cats.has("abusive_language")) f.push("insulting language was used");
  if (cats.has("excessive_contact")) f.push("there were many calls");
  if (v.counts.outsideHoursEvents > 0) f.push("some calls or messages came late at night or early in the morning");
  if (cats.has("data_misuse")) f.push("the app asked for access to contacts, photos or call logs");
  if (v.cost?.confirmed && v.cost.result.ok) f.push("the true cost of the loan was worked out");
  if (v.register?.kind === "not_found") f.push("the lender was not found on the FCCPC register");
  return f;
}

export const REQUIRED: Record<DraftKind, (rules: Set<string>) => string[]> = {
  lender: (r) => ["YOUR_NAME", "INCIDENT_COUNT", ...["deon-22", "deon-guidelines-43-45"].filter((x) => r.has(x)).map(citeKey)],
  fccpc: (r) => ["YOUR_NAME", "COMPLAINT_DATE", "INCIDENT_COUNT", ...["deon-26"].filter((x) => r.has(x)).map(citeKey)],
  ndpc: (r) => ["YOUR_NAME", "CONTACTS_REACHED", ...["ndpa-complaint"].filter((x) => r.has(x)).map(citeKey)],
  contacts: () => [],
};

const TOKEN = /\{\{([A-Za-z0-9_:\-]+)\}\}/g;
const FORBIDDEN = /\b(illegal|criminal|fraudster|fraud|unlawful|scam|scammer|crook)\b/i;

/** Returns a list of problems; empty means the text is acceptable. Digits may only come from placeholders. */
export function validateDraftText(text: string, allowed: Set<string>, required: string[] = []): string[] {
  const problems: string[] = [];
  const used = new Set<string>();
  for (const m of text.matchAll(TOKEN)) { used.add(m[1]); if (!allowed.has(m[1])) problems.push(`unknown placeholder {{${m[1]}}}`); }
  const rest = text.replace(TOKEN, " ");
  const digit = rest.match(/.{0,20}\d.{0,12}/);
  if (digit) problems.push(`a digit appears outside a placeholder: "${digit[0].trim()}". Write every number, date, amount and section number only through a placeholder`);
  if (/\{\{|\}\}/.test(rest)) problems.push("malformed placeholder braces");
  const bad = rest.match(FORBIDDEN);
  if (bad) problems.push(`forbidden word "${bad[0]}": do not label the lender or anyone illegal, criminal or fraudulent`);
  for (const r of required) if (!used.has(r)) problems.push(`missing required placeholder {{${r}}}`);
  if (text.trim().length < 40) problems.push("text is too short");
  return problems;
}

/** Substitutes placeholders, and collapses the double full stop that appears when a filled sentence already ends in one. */
export const fill = (text: string, values: Record<string, string>) =>
  text.replace(TOKEN, (_, k) => values[k] ?? `[${k}]`).replace(/([^.])\.\.(?!\.)/g, "$1.").replace(/\.(["”])\./g, ".$1");

const BASE: Record<DraftKind, string[]> = {
  lender: ["APP_NAME", "COMPANY", "YOUR_NAME", "YOUR_PHONE", "YOUR_STATE", "TODAY", "FIRST_DATE", "LAST_DATE", "DAYS_SPAN", "INCIDENT_COUNT", "MESSAGE_COUNT", "CALL_COUNT", "CONTACTS_REACHED", "NIGHT_CONTACTS", "LOAN_DATE", "RECEIVED", "UPFRONT", "TOTAL_REPAY", "COST", "LOAN_DAYS", "TRUE_ANNUAL", "EVIDENCE_NOTE"],
  fccpc: ["APP_NAME", "COMPANY", "YOUR_NAME", "YOUR_PHONE", "YOUR_STATE", "TODAY", "FIRST_DATE", "LAST_DATE", "DAYS_SPAN", "INCIDENT_COUNT", "MESSAGE_COUNT", "CALL_COUNT", "CONTACTS_REACHED", "NIGHT_CONTACTS", "LOAN_DATE", "RECEIVED", "UPFRONT", "TOTAL_REPAY", "COST", "LOAN_DAYS", "TRUE_ANNUAL", "REGISTER_STATEMENT", "COMPLAINT_DATE", "ESCALATION_DATE", "FCCPC_EMAIL", "EVIDENCE_NOTE"],
  ndpc: ["APP_NAME", "COMPANY", "YOUR_NAME", "YOUR_PHONE", "YOUR_STATE", "TODAY", "FIRST_DATE", "LAST_DATE", "DAYS_SPAN", "INCIDENT_COUNT", "MESSAGE_COUNT", "CALL_COUNT", "CONTACTS_REACHED", "NIGHT_CONTACTS", "COMPLAINT_DATE", "EVIDENCE_NOTE"],
  contacts: ["YOUR_NAME", "FCCPC_EMAIL"],
};
/** Rules a letter may cite: the ones about its own process, plus rules that actually matched this case and fit the letter. */
const PROCESS_RULES: Record<DraftKind, string[]> = { lender: ["deon-22", "deon-guidelines-43-45", "deon-21b"], fccpc: ["deon-26", "deon-guidelines-43-45"], ndpc: ["ndpa-complaint"], contacts: [] };
const SCOPE: Record<DraftKind, string[] | "all"> = {
  lender: ["deon-21a", "deon-form001-contacts", "ndpa-lawful-basis", "ndpa-principles", "deon-18a", "deon-17a", "deon-19f", "deon-19h"],
  fccpc: "all", ndpc: ["ndpa-lawful-basis", "ndpa-principles", "deon-21a", "deon-form001-contacts"], contacts: [],
};

/** Placeholder names and descriptions offered to the model for one letter. Values are never included. */
export function allowedFor(kind: DraftKind, values: Record<string, string>, rules: Rule[], matchedRuleIds: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of BASE[kind]) if (k in values) out[k] = PLACEHOLDER_DOC[k];
  const byId = new Map(rules.map((r) => [r.id, r]));
  const scope = SCOPE[kind];
  const ids = new Set([...PROCESS_RULES[kind], ...matchedRuleIds.filter((id) => scope === "all" ? id !== "deon-27" : scope.includes(id))]);
  for (const id of ids) {
    const r = byId.get(id);
    if (!r) continue;
    out[citeKey(id)] = `citation for: ${r.title}`;
    out[quoteKey(id)] = `the exact quoted words of: ${r.title} (put it inside quotation marks yourself)`;
  }
  return out;
}

// ---- deterministic fallbacks, used only if the model's draft fails validation twice
const has = (v: Record<string, string>, k: string) => k in v;
const cite = (v: Record<string, string>, id: string) => (has(v, citeKey(id)) ? ` (${v[citeKey(id)]})` : "");

export function templateDraft(kind: Exclude<DraftKind, "contacts">, v: Record<string, string>): Draft {
  const facts = `Between ${v.FIRST_DATE ?? "[first date]"} and ${v.LAST_DATE ?? "[last date]"}, ${v.COMPANY} contacted me and people in my contacts in ways I believe go beyond fair collection. My records show ${v.INCIDENT_COUNT} (${v.MESSAGE_COUNT} and ${v.CALL_COUNT}), reaching ${v.CONTACTS_REACHED} in my contacts.`;
  const reg = has(v, "REGISTER_STATEMENT") ? `\n\n${v.REGISTER_STATEMENT}` : "";
  const cost = has(v, "TRUE_ANNUAL") ? `\n\nThe loan paid out ${v.RECEIVED} and ${v.TOTAL_REPAY} was to be repaid in ${v.LOAN_DAYS}, a simple annual rate of ${v.TRUE_ANNUAL}.` : "";
  const sign = `\n\nYours faithfully,\n${v.YOUR_NAME}\n${v.YOUR_PHONE}\n${v.YOUR_STATE}`;
  if (kind === "lender") return {
    subject: `Complaint about debt collection: ${v.APP_NAME}`,
    body: `To the Complaints Team, ${v.COMPANY},\n\nThis is a complaint about how my ${v.APP_NAME} loan is being collected. It is not a claim that I owe nothing.\n\n${facts}\n\nI ask you to: stop contacting people in my contacts about my loan; confirm in writing that you have deleted my contacts data and will not use it; and send me a statement of my account${cite(v, "deon-21b")}.\n\nI am making this complaint to you first, as the rules require${cite(v, "deon-22")}${cite(v, "deon-guidelines-43-45")}. Please resolve it within the time they set.${cost}\n\n${v.EVIDENCE_NOTE}${sign}`,
  };
  if (kind === "fccpc") return {
    subject: `Complaint about a digital lender: ${v.APP_NAME}`,
    body: `To the FCCPC Lenders Task Force,\n\nI complained to ${v.COMPANY} on ${v.COMPLAINT_DATE}. [Describe the lender's reply, or say there was none.]\n\n${facts}${reg}${cost}\n\nI am asking the Commission to look into this${cite(v, "deon-26")}.\n\n${v.EVIDENCE_NOTE}${sign}`,
  };
  return {
    subject: `Data protection complaint: ${v.APP_NAME}`,
    body: `To the Nigeria Data Protection Commission,\n\nI am making a complaint about ${v.COMPANY}${cite(v, "ndpa-complaint")}.\n\n${facts} I did not agree to people in my contacts being messaged about my loan${cite(v, "ndpa-lawful-basis")}.\n\nI ask the Commission to investigate.\n\n${v.EVIDENCE_NOTE}${sign}`,
  };
}

export const CONTACTS_FALLBACK: ContactsDraft = {
  english: "Hello. You may have received messages about me from a loan app. They are part of a harassment campaign, and I am reporting it to the regulator, the FCCPC. Please take a screenshot of any message you got and send it to me, and please do not reply to them. Thank you for understanding.",
  pidgin: "Hello. E fit be say you don get message about me from one loan app. Na harassment dem dey do, and I dey report am to the regulator, FCCPC. Abeg screenshot any message wey you get, send am give me, and no reply dem. Thank you say you understand.",
};
