export const ngn = (n: number) => "₦" + Math.round(n).toLocaleString("en-NG");

/** Percentages for people: capped so a short loan does not show a 12-digit number. */
export function pct(n: number, digits = 0): string {
  const v = n * 100;
  if (v >= 1_000_000) return "over 1,000,000%";
  return v.toLocaleString("en-NG", { maximumFractionDigits: digits }) + "%";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12-12T21:41" -> "12 Dec 2026, 9:41 PM"; date-only -> "12 Dec 2026"; null -> "Date unclear". */
export function fmtWhen(at: string | null): string {
  if (!at) return "Date unclear";
  const [y, m, d] = at.slice(0, 10).split("-").map(Number);
  const day = `${d} ${MONTHS[m - 1]} ${y}`;
  if (at.length < 16) return day;
  const h = +at.slice(11, 13), min = at.slice(14, 16);
  return `${day}, ${h % 12 === 0 ? 12 : h % 12}:${min} ${h < 12 ? "AM" : "PM"}`;
}
export function fmtDay(iso: string): string { return fmtWhen(iso.slice(0, 10)); }
export function fmtDate(d: Date): string { return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; }
export function fmtDateTime(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return fmtWhen(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`);
}

const isPhoneLike = (s: string) => /^[+\d\s().-]+$/.test(s.trim()) && s.replace(/\D/g, "").length >= 7;
/** Contacts' phone numbers are masked by default: only the last 3 digits show. Names are left alone. */
export function maskContact(v: string | null, mask: boolean): string | null {
  if (!v || !mask || !isPhoneLike(v)) return v;
  return "••••••••" + v.replace(/\D/g, "").slice(-3);
}

export const CATEGORY_LABEL: Record<string, string> = {
  contact_shaming: "Contact shaming", threat: "Threat", abusive_language: "Abusive language", excessive_contact: "Excessive contact",
  false_claim: "False claim", data_misuse: "Data misuse", fee_disclosure: "Fee disclosure", automatic_loan: "Automatic loan", other: "Other",
};
export const NGN_PER_USD_ASSUMED = 1500; // assumption for the Routing panel's naira estimate; labelled as such on screen
