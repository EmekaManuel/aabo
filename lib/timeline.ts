import { editDistance, normText, similarity } from "./text";

export type Kind = "message" | "call_log" | "loan_offer" | "permission_screen" | "receipt" | "other";
/** screenshot_read output plus ids added by code. `recipient` is an addition to the CLAUDE.md schema, needed to count distinct contacts. */
export interface Reading {
  id: string;
  hash: string; // SHA-256 of the image bytes
  kind: Kind;
  platform?: string;
  sender: string | null;
  recipient?: string | null;
  recipient_is_contact: boolean | null;
  datetime: string | null;
  text: string | null;
  calls: { number: string; datetime: string | null; missed: boolean }[];
  amounts_ngn: number[];
  confidence: number;
}
export interface TimelineEvent {
  id: string;
  sourceId: string;
  type: "message" | "call";
  sender: string | null;
  recipient: string | null;
  toContact: boolean | null;
  /** Wall-clock time as shown, "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm". No time zone is assumed. */
  at: string | null;
  text: string | null;
  missed?: boolean;
}
export interface NumberRepair { from: string; to: string }
export interface Duplicate { id: string; duplicateOf: string; reason: "same_image" | "same_sender_similar_text" | "same_call" }

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const p2 = (n: number) => String(n).padStart(2, "0");

/** Parse the datetimes models return into a wall-clock string. Returns null when the date or year is not clear. */
export function parseWallTime(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  let y: number, mo: number, d: number;
  let rest = "";
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(.*))?$/);
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; rest = m[4] ?? ""; }
  else if ((m = s.match(/^(\d{1,2})[\s\-]+([A-Za-z]{3,9})[a-z]*\.?,?\s+(\d{4})[,\s]*(.*)$/))) {
    const i = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()); if (i < 0) return null;
    d = +m[1]; mo = i + 1; y = +m[3]; rest = m[4];
  } else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[,\s]*(.*)$/))) { d = +m[1]; mo = +m[2]; y = +m[3]; rest = m[4]; } // day first
  else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const date = `${y}-${p2(mo)}-${p2(d)}`;
  const t = rest.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp]\.?[Mm]\.?)?/);
  if (!t) return date;
  let h = +t[1]; const min = +t[2];
  if (t[3]) { const pm = /p/i.test(t[3]); if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; }
  if (h > 23 || min > 59) return date;
  return `${date}T${p2(h)}:${p2(min)}`;
}

/** Text used only for comparing messages: strips "Forwarded" / "From <number>:" wrappers that models include inconsistently. */
export function comparableText(t: string | null): string {
  return normText(t ?? "").replace(/^forwarded\s+/, "").replace(/^from\s+[+\d\s]{6,}\s*/, "").trim();
}
function sameText(a: string, b: string): boolean {
  const x = comparableText(a), y = comparableText(b);
  if (!x || !y) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return similarity(x, y) >= 0.9 || (short.length >= 20 && long.includes(short));
}
const digitsOf = (s: string) => s.replace(/\D/g, "");
const isPhoneLike = (s: string) => /^[+\d\s().-]+$/.test(s.trim()) && digitsOf(s).length >= 8;
const local = (d: string) => (d.startsWith("234") ? "0" + d.slice(3) : d);
const validNg = (d: string) => /^0\d{10}$/.test(local(d)) && (d.startsWith("0") ? d.length === 11 : d.length === 13);

/**
 * Models sometimes drop or add a digit when reading a phone number ("0805 111 223"). A Nigerian mobile number is 11 digits
 * (or 13 with 234), so a number of the wrong length that is exactly one inserted or deleted digit away from a valid number
 * seen elsewhere in the case is mapped to that number. Substitutions are never merged: two valid numbers stay separate.
 */
export function repairPhoneNumbers(values: (string | null)[]): Map<string, string> {
  const freq = new Map<string, number>();
  for (const v of values) if (v && isPhoneLike(v)) freq.set(v.trim(), (freq.get(v.trim()) ?? 0) + 1);
  const valid = [...freq].filter(([v]) => validNg(digitsOf(v)));
  const out = new Map<string, string>();
  for (const [v] of freq) {
    const d = local(digitsOf(v));
    if (validNg(digitsOf(v))) continue;
    const near = valid.filter(([w]) => { const e = local(digitsOf(w)); return Math.abs(e.length - d.length) === 1 && editDistance(d, e) === 1; });
    if (!near.length) continue;
    const top = Math.max(...near.map(([, n]) => n));
    const best = near.filter(([, n]) => n === top);
    if (best.length === 1) out.set(v, best[0][0]);
  }
  return out;
}

/** One display format per number, so "08051112233", "0805-111-2233" and "+234 805 111 2233" group together. */
export function formatPhone(s: string): string {
  const d = digitsOf(s);
  if (!isPhoneLike(s) || !validNg(d)) return s.trim();
  const l = local(d);
  return `${l.slice(0, 4)} ${l.slice(4, 7)} ${l.slice(7)}`;
}

const minutes = (at: string) => Date.parse(at.length === 10 ? `${at}T00:00:00Z` : `${at}:00Z`) / 60_000;
const normSender = (s: string | null) => (s ?? "").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

export function buildTimeline(readings: Reading[]): { events: TimelineEvent[]; duplicates: Duplicate[]; numberRepairs: NumberRepair[] } {
  const duplicates: Duplicate[] = [];
  const seenHash = new Map<string, string>();
  const kept: Reading[] = [];
  for (const r of readings) {
    const first = seenHash.get(r.hash);
    if (first) { duplicates.push({ id: r.id, duplicateOf: first, reason: "same_image" }); continue; }
    seenHash.set(r.hash, r.id); kept.push(r);
  }

  const candidates: TimelineEvent[] = [];
  for (const r of kept) {
    if (r.kind === "message" && (r.text ?? "").trim()) {
      candidates.push({ id: `${r.id}:m`, sourceId: r.id, type: "message", sender: r.sender, recipient: r.recipient ?? null, toContact: r.recipient_is_contact, at: parseWallTime(r.datetime), text: r.text });
    }
    if (r.kind === "call_log") {
      r.calls.forEach((c, i) => candidates.push({ id: `${r.id}:c${i}`, sourceId: r.id, type: "call", sender: c.number, recipient: null, toContact: false, at: parseWallTime(c.datetime), text: null, missed: c.missed }));
    }
  }

  const fixes = repairPhoneNumbers(candidates.map((c) => c.sender));
  const numberRepairs = [...fixes].map(([from, to]) => ({ from, to }));
  for (const c of candidates) { if (!c.sender) continue; c.sender = formatPhone(fixes.get(c.sender.trim()) ?? c.sender); }

  const events: TimelineEvent[] = [];
  for (const e of candidates) {
    const dup = events.find((o) => {
      if (o.type !== e.type) return false;
      // Two lines of an exported chat are two real sends, never a duplicate screenshot of each other.
      if (o.sourceId.startsWith("chat-") && e.sourceId.startsWith("chat-")) return false;
      if (e.type === "call") return o.at && e.at && o.at === e.at && o.at.length > 10 && normSender(o.sender) === normSender(e.sender);
      if (!o.at || !e.at || o.at.length < 16 || e.at.length < 16) return false;
      return normSender(o.sender) === normSender(e.sender) && Math.abs(minutes(o.at) - minutes(e.at)) <= 2 &&
        sameText(o.text ?? "", e.text ?? "");
    });
    if (dup) duplicates.push({ id: e.id, duplicateOf: dup.id, reason: e.type === "call" ? "same_call" : "same_sender_similar_text" });
    else events.push(e);
  }

  events.sort((a, b) => (a.at && b.at ? a.at.localeCompare(b.at) : a.at ? -1 : b.at ? 1 : 0));
  return { events, duplicates, numberRepairs };
}

export interface Counts {
  messages: number;
  calls: number;
  messagesPerDay: Record<string, number>;
  callsPerDay: Record<string, number>;
  /** Distinct named contacts who received a message. */
  distinctContactsReached: number;
  /** Messages to contacts where the recipient could not be named; each may or may not be a new person. */
  unnamedContactMessages: number;
  /** First to last dated event, inclusive. */
  daysSpan: number;
  /** Contact events (messages or calls) with a known time outside 08:00 to 20:00. */
  outsideHoursEvents: number;
  undatedEvents: number;
}

export function computeCounts(events: TimelineEvent[]): Counts {
  const messagesPerDay: Record<string, number> = {}, callsPerDay: Record<string, number> = {};
  const contacts = new Set<string>();
  let unnamed = 0, outside = 0, undated = 0, messages = 0, calls = 0;
  const dates: string[] = [];
  for (const e of events) {
    e.type === "message" ? messages++ : calls++;
    if (!e.at) { undated++; } else {
      const day = e.at.slice(0, 10); dates.push(day);
      const bucket = e.type === "message" ? messagesPerDay : callsPerDay;
      bucket[day] = (bucket[day] ?? 0) + 1;
      if (e.at.length >= 16) { const h = +e.at.slice(11, 13); if (h < 8 || h >= 20) outside++; }
    }
    if (e.type === "message" && e.toContact) {
      const name = normSender(e.recipient);
      if (name) contacts.add(name); else unnamed++;
    }
  }
  dates.sort();
  const daysSpan = dates.length ? Math.round((minutes(dates[dates.length - 1]) - minutes(dates[0])) / 1440) + 1 : 0;
  return { messages, calls, messagesPerDay, callsPerDay, distinctContactsReached: contacts.size, unnamedContactMessages: unnamed, daysSpan, outsideHoursEvents: outside, undatedEvents: undated };
}
