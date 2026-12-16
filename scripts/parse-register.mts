import { readFileSync, writeFileSync } from "node:fs";
const html = readFileSync(process.argv[2], "utf8");
const SOURCE = "https://fccpc.gov.ng/registration-of-digital-money-lenders/approvals-of-dmls/";
const SNAP = process.argv[3];
const heads: [string, string][] = [["Approval","full"],["conditional approval","conditional"],["apps and companies on FCCPC watchlist","watchlist"],["delisted apps","delisted"],["waivers\\s*<br>\\s*\\[ licensed by CBN \\]","waiver_cbn"]];
const pos = heads.map(([h, s]) => {
  const re = new RegExp(`<h2 class="elementor-heading-title[^>]*>(?:\\s|&nbsp;)*${h}(?:\\s|&nbsp;)*</h2>`, "i");
  const m = re.exec(html); if (!m) throw new Error("no heading " + h);
  return { s, i: m.index };
}).sort((a, b) => a.i - b.i);
const clean = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const rows: string[][] = [];
const seen = new Set<string>();
pos.forEach((p, k) => {
  const end = k + 1 < pos.length ? pos[k + 1].i : html.indexOf("About us", p.i);
  const seg = html.slice(p.i, end);
  for (const tr of seg.match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
    const tds = (tr.match(/<td[\s\S]*?<\/td>/g) ?? []).map(clean);
    if (!tds.length) continue;
    const [sn, ...rest] = tds;
    const [company, apps] = rest.length >= 3 || p.s === "full" || p.s === "conditional" || p.s === "waiver_cbn" ? [rest[0], rest[1] ?? ""] : ["", rest[0] ?? ""];
    if (/^NAME OF/i.test(company) || /^NAME OF APP/i.test(apps)) continue;
    const key = [p.s, sn, company, apps].join("|");
    if (seen.has(key)) continue; seen.add(key);
    rows.push([company, apps, p.s, SOURCE, SNAP]);
  }
});
const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
writeFileSync("data/register.csv", ["company,app_names,status,source_url,snapshot_date", ...rows.map(r => r.map(q).join(","))].join("\n") + "\n");
const c: Record<string, number> = {}; rows.forEach(r => c[r[2]] = (c[r[2]] || 0) + 1); console.log(c);
