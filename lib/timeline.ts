import { normText, similarity } from "./text";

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

const minutes = (at: string) => Date.parse(at.length === 10 ? `${at}T00:00:00Z` : `${at}:00Z`) / 60_000;
const normSender = (s: string | null) => (s ?? "").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

export function buildTimeline(readings: Reading[]): { events: TimelineEvent[]; duplicates: Duplicate[] } {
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

  const events: TimelineEvent[] = [];
  for (const e of candidates) {
    const dup = events.find((o) => {
      if (o.type !== e.type) return false;
      if (e.type === "call") return o.at && e.at && o.at === e.at && o.at.length > 10 && normSender(o.sender) === normSender(e.sender);
      if (!o.at || !e.at || o.at.length < 16 || e.at.length < 16) return false;
      return normSender(o.sender) === normSender(e.sender) && Math.abs(minutes(o.at) - minutes(e.at)) <= 2 &&
        similarity(normText(o.text ?? ""), normText(e.text ?? "")) >= 0.9;
    });
    if (dup) duplicates.push({ id: e.id, duplicateOf: dup.id, reason: e.type === "call" ? "same_call" : "same_sender_similar_text" });
    else events.push(e);
  }

  events.sort((a, b) => (a.at && b.at ? a.at.localeCompare(b.at) : a.at ? -1 : b.at ? 1 : 0));
  return { events, duplicates };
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
