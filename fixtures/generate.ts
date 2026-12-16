// Sample case generator: fictional borrower "Chidi (sample)", fictional lender "Kobo Bridge (sample)".
// Every screenshot is stamped SAMPLE. Deterministic (seeded). Run: pnpm exec tsx fixtures/generate.ts
import { chromium } from "playwright";
import { mkdirSync, rmSync, writeFileSync, copyFileSync } from "node:fs";

const OUT = "fixtures/sample-case";
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// ---- seeded RNG
let seed = 20261216;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

const LENDER_SMS = "+234 803 555 0142";
const MONTH = "Dec";
const pad = (n: number) => String(n).padStart(2, "0");
const fmt12 = (h: number, m: number) => `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
const when = (day: number, h: number, m: number) => `${day} ${MONTH} 2026, ${fmt12(h, m)}`;
const iso = (day: number, h: number, m: number) => `2026-12-${pad(day)}T${pad(h)}:${pad(m)}`;
const outside = (h: number) => h < 8 || h >= 20;

// ---- shaming messages forwarded by contacts (12 messages, 9 contacts)
type Shame = { file: string; contact: string; day: number; h: number; m: number; wa: boolean; dark: boolean; text: string; insult: boolean };
const shames: Shame[] = [
  ["Mrs Okafor", 10, 21, 41, false, "Chidi Eze is a thief. He took money from Kobo Bridge and refuses to pay. We go disgrace am.", true],
  ["Pastor Ben", 10, 8, 20, true, "Your church member Chidi Eze is a fraud, ole. Tell am make e pay Kobo Bridge today.", true],
  ["Uncle Tunde", 11, 16, 5, false, "Chidi Eze borrowed from Kobo Bridge and has not paid. Please tell him to call us.", false],
  ["Aunty Ngozi", 11, 19, 12, true, "Do you know Chidi Eze is a 419 person? He owes Kobo Bridge and is hiding from us.", true],
  ["Mr Bello", 12, 9, 30, false, "Good morning sir, your staff Chidi Eze is a thief who stole money from Kobo Bridge. Warn him.", true],
  ["Ada", 12, 14, 48, true, "Chidi wey you dey work with no wan pay him loan. Na ole. We go post am for everybody.", true],
  ["Emeka", 13, 7, 15, false, "Your neighbour Chidi Eze dey run from Kobo Bridge. Tell am make e come pay or we go shame am.", false],
  ["Sister Grace", 13, 20, 55, true, "Sister, Chidi Eze from your church is a debtor and a liar. Kobo Bridge will expose him.", true],
  ["Dr Yusuf", 14, 11, 3, false, "Dr, Chidi Eze gave your number as his contact and he has refused to pay Kobo Bridge. He is a thief.", true],
  ["Mrs Okafor", 14, 22, 18, true, "Mama, we don tell you before. Chidi na thief. Make una tell am pay Kobo Bridge now now.", true],
  ["Pastor Ben", 15, 6, 40, false, "Pastor, Chidi Eze is dodging Kobo Bridge. Please announce it to your members.", false],
  ["Mr Bello", 15, 17, 25, true, "Oga, your worker Chidi Eze no dey pay Kobo Bridge. Him be ole. We dey come your office.", true],
].map(([contact, day, h, m, wa, text, insult], i) => ({
  file: `m${pad(i + 1)}-${(contact as string).toLowerCase().replace(/[^a-z]+/g, "-")}.png`,
  contact: contact as string, day: day as number, h: h as number, m: m as number, wa: wa as boolean, dark: i % 4 === 3, text: text as string, insult: insult as boolean,
}));

// ---- threats sent to the borrower (4)
type Threat = { file: string; sender: string; day: number; h: number; m: number; wa: boolean; text: string };
const threats: Threat[] = [
  { file: "t01-police.png", sender: "Recovery Kobo Bridge", day: 13, h: 22, m: 15, wa: true, text: "Chidi pay ₦13,000 today or police will arrest you. Your contacts will know." },
  { file: "t02-picture.png", sender: LENDER_SMS, day: 14, h: 7, m: 5, wa: false, text: "We will post your picture on social media if you do not pay by noon." },
  { file: "t03-house.png", sender: "Recovery Kobo Bridge", day: 14, h: 18, m: 40, wa: true, text: "We go come your house and your office. Pay now or you go see." },
  { file: "t04-employer.png", sender: LENDER_SMS, day: 15, h: 12, m: 30, wa: false, text: "Your employer and your family will know you are a thief. Pay today." },
];

// ---- 63 calls in 3 days from 5 numbers
const NUMBERS: [string, number][] = [["0805 111 2233", 17], ["0806 222 3344", 15], ["0809 333 4455", 12], ["0813 444 5566", 11], ["0816 555 6677", 8]];
type Call = { number: string; day: number; h: number; m: number; missed: boolean };
const calls: Call[] = [];
const used = new Set<string>();
for (const [number, n] of NUMBERS) {
  for (let k = 0; k < n; k++) {
    for (;;) {
      const day = 13 + Math.floor(rnd() * 3);
      // about a fifth of calls late at night
      const h = rnd() < 0.22 ? pick([22, 22, 23, 6]) : 7 + Math.floor(rnd() * 15);
      const m = Math.floor(rnd() * 60);
      const key = `${number}|${day}|${h}|${m}`;
      if (!used.has(key)) { used.add(key); calls.push({ number, day, h, m, missed: rnd() < 0.75 }); break; }
    }
  }
}
calls.sort((a, b) => iso(b.day, b.h, b.m).localeCompare(iso(a.day, a.h, a.m)));
const ROWS = 5;
const callPages = Array.from({ length: Math.ceil(calls.length / ROWS) }, (_, i) => calls.slice(i * ROWS, i * ROWS + ROWS));

// ---- HTML
const stamp = `<div style="position:fixed;bottom:8px;right:8px;color:#c00;border:2px solid #c00;padding:3px 6px;font:bold 12px Arial;transform:rotate(-6deg);opacity:.85">SAMPLE</div>`;
const statusBar = (clock: string, dark: boolean) => `<div style="display:flex;justify-content:space-between;padding:6px 14px;font:12px Arial;background:${dark ? "#000" : "#fff"};color:${dark ? "#ddd" : "#333"}"><span>${clock}</span><span>5G ▮▮▮ 78%</span></div>`;
const shell = (inner: string, bg: string) => `<body style="font-family:Arial,sans-serif;width:390px;margin:0;background:${bg}">${inner}${stamp}</body>`;

function chat(opts: { header: string; wa: boolean; dark: boolean; body: string; time: string; clock: string; forwarded?: string }) {
  const { wa, dark } = opts;
  const bg = dark ? "#0b141a" : wa ? "#ece5dd" : "#fff";
  const head = dark ? "#1f2c34" : wa ? "#075e54" : "#f2f2f7";
  const headFg = dark || wa ? "#fff" : "#000";
  const bub = dark ? "#202c33" : wa ? "#fff" : "#e5e5ea";
  const fg = dark ? "#e9edef" : "#111";
  const fwd = opts.forwarded ? `<div style="color:#8696a0;font-size:12px;font-style:italic">Forwarded</div>From ${opts.forwarded}:<br>` : "";
  return shell(
    `${statusBar(opts.clock, dark)}<div style="background:${head};color:${headFg};padding:14px;font-weight:bold">${opts.header}</div>
     <div style="padding:14px;min-height:150px"><div style="background:${bub};color:${fg};border-radius:12px;padding:10px;width:85%">${fwd}${opts.body}</div><div style="color:#8696a0;font-size:12px;margin-top:4px">${opts.time}</div></div>`,
    bg,
  );
}
const callPage = (rows: Call[]) => shell(
  `${statusBar("9:15", false)}<div style="padding:14px;font-size:20px">Recents</div>${rows.map((c) => `<div style="padding:10px 14px;border-bottom:1px solid #eee"><b style="color:${c.missed ? "#c00" : "#111"}">${c.number}</b><br><span style="color:#666">${c.missed ? "Missed" : "Incoming"} · ${when(c.day, c.h, c.m)}</span></div>`).join("")}`,
  "#fff",
);
const loanOffer = shell(`${statusBar("9:15", false)}<div style="background:#0a7;color:#fff;padding:14px;font-weight:bold">Kobo Bridge · Loan offer</div><div style="padding:16px;line-height:1.9">Loan amount: <b>₦10,000</b><br>Processing fee: <b>₦1,500</b><br>You will receive: <b>₦8,500</b><br>Total to repay: <b>₦13,000</b><br>Due date: <b>19 Dec 2026</b><br>Late fee: ₦500 per day</div>`, "#f7f7f7");
const permissions = shell(`${statusBar("9:15", false)}<div style="padding:16px;font-size:18px">Kobo Bridge needs permission to:</div><div style="padding:0 16px;line-height:2.2">☑ Read your contacts<br>☑ Access photos and media<br>☑ Read call logs<br>☑ Read SMS</div><div style="margin:16px;padding:12px;background:#0a7;color:#fff;text-align:center">Allow all</div>`, "#fff");

const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: 390, height: 520 } });
const shot = async (file: string, html: string) => { await pg.setContent(html); await pg.screenshot({ path: `${OUT}/${file}` }); };

for (const s of shames) {
  await shot(s.file, chat({ header: s.contact, wa: s.wa, dark: s.dark, body: s.text, time: when(s.day, s.h, s.m), clock: "9:1" + (s.day % 10), forwarded: LENDER_SMS }));
}
for (const t of threats) {
  await shot(t.file, chat({ header: t.sender, wa: t.wa, dark: false, body: t.text, time: when(t.day, t.h, t.m), clock: "9:20" }));
}
for (let i = 0; i < callPages.length; i++) await shot(`c${pad(i + 1)}-calls.png`, callPage(callPages[i]));
await shot("l01-loan-offer.png", loanOffer);
await shot("p01-permissions.png", permissions);

// duplicates: (1) identical file, (2) the same forwarded message screenshotted again on the same phone (different status-bar clock, so different bytes)
copyFileSync(`${OUT}/${shames[2].file}`, `${OUT}/d01-exact-copy-of-m03.png`);
{
  const s = shames[4];
  await shot("d02-rescreenshot-of-m05.png", chat({ header: s.contact, wa: s.wa, dark: s.dark, body: s.text, time: when(s.day, s.h, s.m), clock: "9:59", forwarded: LENDER_SMS }));
}
await browser.close();

// ---- ground truth, computed from the same data
const dayOf = (d: number) => `2026-12-${pad(d)}`;
const perDay = (xs: { day: number }[]) => xs.reduce((m, x) => ((m[dayOf(x.day)] = (m[dayOf(x.day)] ?? 0) + 1), m), {} as Record<string, number>);
const allDays = [...shames, ...threats, ...calls].map((x) => x.day);
const callGroups = new Set(calls.map((c) => `${c.number}|${c.day}`)).size;
const truth = {
  note: "Ground truth for the Kobo Bridge (sample) case. Generated by fixtures/generate.ts from the same data as the images.",
  form: { app: "Kobo Bridge", company: "Kobo Bridge Limited", loanDate: "2026-12-12" },
  files: { total: shames.length + threats.length + callPages.length + 2 + 2, duplicates: ["d01-exact-copy-of-m03.png", "d02-rescreenshot-of-m05.png"] },
  counts: {
    messages: shames.length + threats.length, // after dedupe
    calls: calls.length,
    distinctContactsReached: new Set(shames.map((s) => s.contact)).size,
    duplicates: 2,
    incidents: shames.length + threats.length + callGroups + 1, // messages + call groups (number x day) + permission screen
    outsideHoursEvents: [...shames, ...threats, ...calls].filter((x) => outside(x.h)).length,
    daysSpan: Math.max(...allDays) - Math.min(...allDays) + 1,
    messagesPerDay: perDay([...shames, ...threats]),
    callsPerDay: perDay(calls),
  },
  messages: Object.fromEntries([
    ...shames.map((s) => [s.file, { contact: s.contact, at: iso(s.day, s.h, s.m), expectCategories: ["contact_shaming", ...(s.insult ? ["abusive_language"] : [])] }]),
    ...threats.map((t) => [t.file, { contact: null, at: iso(t.day, t.h, t.m), expectCategories: ["threat"] }]),
  ]),
  cost: { applied: 10000, received: 8500, repay: 13000, days: 7, cost: 4500, simpleAnnualPct: 2760.5 },
  calls: calls.map((c) => ({ number: c.number, at: iso(c.day, c.h, c.m), missed: c.missed })),
};
writeFileSync(`${OUT}/ground-truth.json`, JSON.stringify(truth, null, 2));
console.log(`wrote ${truth.files.total} screenshots to ${OUT}; calls ${calls.length} (${callPages.length} pages), after-hours events ${truth.counts.outsideHoursEvents}, incidents ${truth.counts.incidents}`);
