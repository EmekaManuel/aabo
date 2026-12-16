import type { Reading } from "./timeline";

/** One line of a WhatsApp "Export chat" file, parsed by code (no model). */
export interface ChatMessage { n: number; at: string | null; author: string | null; text: string; call: "missed" | "call" | null }
export interface ParsedChat { messages: ChatMessage[]; participants: { name: string; count: number }[]; dayFirst: boolean; skipped: number }

// iOS:     [13/12/2026, 22:15:03] Name: text        (also 13/12/26, and 10:15:03 PM)
// Android: 13/12/2026, 22:15 - Name: text          (also 13/12/26, 10:15 pm - Name: text)
const LINE = /^‎?\[?(\d{1,2})[/.](\d{1,2})[/.](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp]\.?\s?[Mm]\.?)?\]?\s*(?:-\s+)?(.*)$/;
const CALL = /^(?:‎)?(missed voice call|missed video call|voice call|video call|missed group voice call|missed group video call)\b/i;
const MEDIA = /(<media omitted>|image omitted|video omitted|audio omitted|sticker omitted|gif omitted|document omitted|<attached: [^>]+>|\(file attached\))/i;
const SYSTEM = /(end-to-end encrypted|created group|added you|changed the subject|changed this group|security code changed|joined using this group|left$|removed |deleted this message|this message was deleted|you blocked this contact|you unblocked this contact|disappearing messages)/i;

export const MAX_CHAT_MESSAGES = 3000;
const p2 = (n: number) => String(n).padStart(2, "0");
const clean = (s: string) => s.replace(/[‎‏‪-‮⁦-⁩]/g, "").trim();

/** Parses the text of a WhatsApp chat export. Dates are wall-clock times as written; the chat decides day-first or month-first once. */
export function parseWhatsAppChat(raw: string): ParsedChat {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const heads: { a: number; b: number; y: number; h: number; mi: number; ap: string | undefined; rest: string; line: number }[] = [];
  const conts: Map<number, string[]> = new Map();
  for (let i = 0; i < lines.length; i++) {
    const m = clean(lines[i]) && lines[i].match(LINE);
    if (m && (m[7].includes(": ") || CALL.test(clean(m[7])) || SYSTEM.test(m[7]))) {
      let y = +m[3]; if (y < 100) y += 2000;
      heads.push({ a: +m[1], b: +m[2], y, h: +m[4], mi: +m[5], ap: m[6], rest: m[7], line: i });
    } else if (heads.length) {
      const k = heads.length - 1; conts.set(k, [...(conts.get(k) ?? []), lines[i]]);
    }
  }
  // US exports put the month first. If any date has a second number above 12, the chat is day-first; if any first number is above 12 it is day-first too.
  const dayFirst = heads.some((x) => x.a > 12) || !heads.some((x) => x.b > 12);

  const messages: ChatMessage[] = [];
  const counts = new Map<string, number>();
  let skipped = 0;
  heads.forEach((x, k) => {
    const d = dayFirst ? x.a : x.b, mo = dayFirst ? x.b : x.a;
    let h = x.h;
    if (x.ap) { const pm = /p/i.test(x.ap); if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; }
    const at = mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && h < 24 && x.mi < 60 ? `${x.y}-${p2(mo)}-${p2(d)} ${p2(h)}:${p2(x.mi)}` : null;
    const rest = clean(x.rest);
    const colon = rest.indexOf(": ");
    let author: string | null = colon > 0 ? clean(rest.slice(0, colon)) : null;
    let text = colon > 0 ? rest.slice(colon + 2) : rest;
    const more = conts.get(k);
    if (more) text += "\n" + more.join("\n");
    text = clean(text);
    if (!author || SYSTEM.test(text) && !CALL.test(text)) { skipped++; return; }
    const call = CALL.test(text) ? (/missed/i.test(text) ? "missed" : "call") : null;
    if (!call && (!text || MEDIA.test(text) && text.replace(MEDIA, "").trim() === "")) { skipped++; return; }
    if (messages.length >= MAX_CHAT_MESSAGES) { skipped++; return; }
    messages.push({ n: messages.length + 1, at, author, text: text.replace(MEDIA, "").trim() || text, call });
    counts.set(author, (counts.get(author) ?? 0) + 1);
  });
  const participants = [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  return { messages, participants, dayFirst, skipped };
}

/** Best guess at the lender's agent: the name in the export's file name ("WhatsApp Chat with X"), else the most active participant. */
export function guessAgent(chat: ParsedChat, fileNames: string[]): string | null {
  for (const f of fileNames) {
    const m = f.match(/WhatsApp Chat (?:with|-)\s*(.+?)(?:\.txt|\.zip)?$/i);
    if (m) { const hit = chat.participants.find((p) => p.name.toLowerCase() === m[1].trim().toLowerCase()); if (hit) return hit.name; }
  }
  return chat.participants[0]?.name ?? null;
}

const amounts = (t: string) => [...t.matchAll(/(?:₦|NGN\s?|N(?=\d))\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/g)].map((m) => +m[1].replace(/,/g, ""));

/** The agent's messages become readings, exactly like a read screenshot (code, not a model). Missed calls become call-log entries. */
export function chatToReadings(chat: ParsedChat, agent: string): Reading[] {
  return chat.messages.filter((m) => m.author === agent).map((m): Reading => ({
    id: `chat-${m.n}`,
    hash: `chat-${m.n}`, // unique per message: a chat line is never an image duplicate of another line
    kind: m.call ? "call_log" : "message",
    platform: "whatsapp",
    sender: agent,
    recipient: null,
    recipient_is_contact: false,
    datetime: m.at,
    text: m.call ? null : m.text,
    calls: m.call ? [{ number: agent, datetime: m.at, missed: m.call === "missed" }] : [],
    amounts_ngn: m.call ? [] : amounts(m.text),
    confidence: 1,
  }));
}

export const isChatId = (id: string) => id.startsWith("chat-");
