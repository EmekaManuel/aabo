import { similarity } from "./text";

export type RegisterStatus = "full" | "conditional" | "watchlist" | "delisted" | "waiver_cbn";
export interface RegisterRow { company: string; apps: string[]; status: RegisterStatus; source_url: string; snapshot_date: string }

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let f = ""; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f.length || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const splitApps = (s: string) =>
  s.split(/,|;|\/|\band\b/i).map((x) => x.trim()).filter((x) => x && x.toUpperCase() !== "N/A");

export function parseRegister(csv: string): RegisterRow[] {
  const [head, ...rows] = parseCsv(csv);
  const ix = (n: string) => head.indexOf(n);
  return rows.map((r) => ({
    company: r[ix("company")] ?? "",
    apps: splitApps(r[ix("app_names")] ?? ""),
    status: r[ix("status")] as RegisterStatus,
    source_url: r[ix("source_url")] ?? "",
    snapshot_date: r[ix("snapshot_date")] ?? "",
  }));
}

const NOISE = new Set(["limited", "ltd", "nigeria", "technologies", "technology"]);
export function normaliseName(s: string, isApp = false): string {
  const words = s.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/)
    .filter((w) => w && !NOISE.has(w) && !(isApp && (w === "app" || w === "apps")));
  return words.join(" ");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12-16" -> "16 Dec 2026"; anything else is returned unchanged. */
export function humanDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : iso;
}

export type RegisterResult =
  | { kind: "listed"; approval: "full" | "conditional"; matched: string; company: string; score: number; message: string }
  | { kind: "possible"; matched: string; company: string; score: number; message: string }
  | { kind: "other_list"; list: "watchlist" | "delisted" | "waiver_cbn"; matched: string; company: string; score: number; message: string }
  | { kind: "not_found"; message: string };

export function checkRegister(rows: RegisterRow[], query: { app?: string; company?: string }, snapshotDate?: string): RegisterResult {
  const date = humanDate(snapshotDate ?? rows[0]?.snapshot_date ?? "unknown date");
  const qs = [
    ...(query.app ? [{ n: normaliseName(query.app, true), app: true }] : []),
    ...(query.company ? [{ n: normaliseName(query.company), app: false }] : []),
  ].filter((q) => q.n);
  const rank = { full: 0, conditional: 1, waiver_cbn: 2, watchlist: 3, delisted: 4 } as const;
  let best: { row: RegisterRow; name: string; score: number } | null = null;
  for (const row of rows) {
    const cands = [{ name: row.company, n: normaliseName(row.company) }, ...row.apps.map((a) => ({ name: a, n: normaliseName(a, true) }))].filter((c) => c.n);
    for (const c of cands) for (const q of qs) {
      const score = similarity(q.n, c.n);
      if (!best || score > best.score + 1e-9 || (Math.abs(score - best.score) < 1e-9 && rank[row.status] < rank[best.row.status])) best = { row, name: c.name, score };
    }
  }
  const notFound: RegisterResult = { kind: "not_found", message: `Not found on the FCCPC register as of ${date}. The FCCPC advises caution with lenders not on its current list.` };
  if (!best || best.score < 0.75) return notFound;
  const company = best.row.company || best.name;
  if (best.score < 0.9) return { kind: "possible", matched: best.name, company, score: best.score, message: `Possible match: ${best.name}, confirm.` };
  const s = best.row.status;
  if (s === "full" || s === "conditional")
    return { kind: "listed", approval: s, matched: best.name, company, score: best.score, message: `Listed on the FCCPC register (${s === "full" ? "full" : "conditional"} approval) as of ${date}` };
  const label = { watchlist: "on the FCCPC watchlist", delisted: "among the FCCPC's delisted apps", waiver_cbn: "as licensed by the CBN (FCCPC waiver)" }[s];
  return { kind: "other_list", list: s, matched: best.name, company, score: best.score, message: `${best.name} appears ${label} as of ${date}.` };
}

/** Server-only helper. The path is statically scoped to data/ so only that file is traced into the deployment. */
export async function loadRegisterFromDisk() {
  const [{ readFile }, { join }] = await Promise.all([import("node:fs/promises"), import("node:path")]);
  return parseRegister(await readFile(join(process.cwd(), "data", "register.csv"), "utf8"));
}
