import { deadlines } from "./deadlines";
import { FCCPC_EMAIL } from "./contacts";
import { DISCLAIMER } from "./status";

/** A calendar file (RFC 5545) with the complaint deadlines. Built in the browser; nothing is stored or sent. */
export interface CalendarOpts { lender?: string; appUrl?: string; now?: Date }

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const day = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Lines longer than 75 bytes are folded: CRLF then one space (RFC 5545, 3.1). Never splits a multi-byte character. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = []; let cur = "", n = 0, limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (n + b > limit) { out.push(cur); cur = ""; n = 0; limit = 74; }
    cur += ch; n += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function complaintCalendar(complaintAt: Date | string, o: CalendarOpts = {}): string {
  const d = deadlines(complaintAt);
  const who = o.lender ? ` (${o.lender})` : "";
  const tail = `\n\n${DISCLAIMER}${o.appUrl ? `\n${o.appUrl}` : ""}`;
  const events = [
    { id: "reg22-24h", on: d.regulations.resolveBy24h, title: `Lender's 24-hour window ends${who}`,
      body: `Reg. 22(d) of the DEON Regulations: the lender should resolve your complaint within 24 hours, or tell you a time of at most 48 hours. Note any reply you got.` },
    { id: "reg22-48h", on: d.regulations.maxBy48h, title: `Lender's 48-hour limit${who}`,
      body: `Reg. 22(d): the longest time the lender may set to resolve your complaint is 48 hours from when you complained.` },
    { id: "fccpc-escalation", on: d.earliestEscalation.conservative, title: `You can now escalate to the FCCPC${who}`,
      body: `Guidelines paras 43 to 45: after written notice and 14 days without a resolution, you may escalate to the FCCPC (${FCCPC_EMAIL}). Open Aabo's Documents page for your FCCPC letter and attach your evidence pack.` },
  ];
  const now = stamp(o.now ?? new Date());
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Aabo//Complaint reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    ...events.flatMap((e) => {
      const next = new Date(e.on.getTime() + 86_400_000);
      return [
        "BEGIN:VEVENT",
        `UID:${e.id}-${day(d.complaintAt)}@aabo`,
        `DTSTAMP:${now}`,
        `DTSTART;VALUE=DATE:${day(e.on)}`,
        `DTEND;VALUE=DATE:${day(next)}`,
        `SUMMARY:${esc(e.title)}`,
        `DESCRIPTION:${esc(e.body + tail)}`,
        "TRANSP:TRANSPARENT",
        "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, "TRIGGER:PT9H", "END:VALARM",
        "END:VEVENT",
      ];
    }),
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadCalendar(complaintAt: Date | string, o: CalendarOpts = {}) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([complaintCalendar(complaintAt, { appUrl: location.origin, ...o })], { type: "text/calendar;charset=utf-8" }));
  a.download = "aabo-complaint-reminders.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
