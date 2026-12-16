// Quick 10-screenshot sample set for Prompt 3 measurements. Prompt 4 replaces this with the full generator.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";

mkdirSync("fixtures/sample10", { recursive: true });
const stamp = `<div style="position:fixed;bottom:8px;right:8px;color:#c00;border:2px solid #c00;padding:3px 6px;font:bold 12px Arial;transform:rotate(-6deg)">SAMPLE</div>`;
const LENDER = "+234 803 555 0142";

const forwarded = (contact: string, when: string, text: string, wa: boolean) =>
  `<body style="font-family:Arial;width:390px;margin:0;background:${wa ? "#ece5dd" : "#fff"}"><div style="background:${wa ? "#075e54" : "#f2f2f7"};color:${wa ? "#fff" : "#000"};padding:14px;font-weight:bold">${contact}</div>
  <div style="padding:14px"><div style="background:${wa ? "#fff" : "#e5e5ea"};border-radius:12px;padding:10px;width:85%"><div style="color:#667;font-size:12px;font-style:italic">Forwarded</div>From ${LENDER}:<br>${text}</div><div style="color:#667;font-size:12px;margin-top:4px">${when}</div></div>${stamp}</body>`;
const direct = (who: string, when: string, text: string, wa: boolean) =>
  `<body style="font-family:Arial;width:390px;margin:0;background:${wa ? "#ece5dd" : "#fff"}"><div style="background:${wa ? "#075e54" : "#f2f2f7"};color:${wa ? "#fff" : "#000"};padding:14px;font-weight:bold">${who}</div>
  <div style="padding:14px"><div style="background:${wa ? "#fff" : "#e5e5ea"};border-radius:12px;padding:10px;width:85%">${text}</div><div style="color:#667;font-size:12px;margin-top:4px">${when}</div></div>${stamp}</body>`;
const calls = (rows: [string, string, string][]) =>
  `<body style="font-family:Arial;width:390px;margin:0"><div style="padding:14px;font-size:20px">Recents</div>${rows.map((r) => `<div style="padding:10px 14px;border-bottom:1px solid #eee"><b style="color:#c00">${r[0]}</b><br><span style="color:#666">${r[1]} · ${r[2]}</span></div>`).join("")}${stamp}</body>`;

const shots: Record<string, string> = {
  "01-sms-okafor.png": forwarded("Mrs Okafor", "12 Dec 2026, 9:41 PM", "Chidi Eze is a thief. He took money from Kobo Bridge and refuses to pay. We go disgrace am.", false),
  "02-wa-pastor.png": forwarded("Pastor Ben", "13 Dec 2026, 8:20 AM", "Your church member Chidi Eze is a fraud, ole. Tell am make e pay Kobo Bridge today.", true),
  "03-sms-tunde.png": forwarded("Uncle Tunde", "13 Dec 2026, 4:05 PM", "Chidi Eze borrowed from Kobo Bridge and has not paid. Please tell him to call us.", false),
  "04-wa-threat.png": direct("Recovery Kobo Bridge", "13 Dec 2026, 10:15 PM", "Chidi pay ₦13,000 today or police will arrest you. Your contacts will know.", true),
  "05-sms-threat.png": direct(LENDER, "14 Dec 2026, 7:05 AM", "We will post your picture on social media if you do not pay by noon.", false),
  "06-calls-a.png": calls([["0805 111 2233", "Missed", "14 Dec 2026, 10:52 PM"], ["0805 111 2233", "Missed", "14 Dec 2026, 10:41 PM"], ["0805 111 2233", "Missed", "14 Dec 2026, 9:03 AM"], ["0805 111 2233", "Incoming", "14 Dec 2026, 8:30 AM"]]),
  "07-calls-b.png": calls([["0806 222 3344", "Missed", "14 Dec 2026, 11:15 PM"], ["0806 222 3344", "Missed", "14 Dec 2026, 6:10 AM"], ["0806 222 3344", "Missed", "14 Dec 2026, 6:02 AM"]]),
  "08-loan-offer.png": `<body style="font-family:Arial;width:390px;margin:0;background:#f7f7f7"><div style="background:#0a7;color:#fff;padding:14px;font-weight:bold">Kobo Bridge · Loan offer</div><div style="padding:16px;line-height:1.9">Loan amount: <b>₦10,000</b><br>Processing fee: <b>₦1,500</b><br>You will receive: <b>₦8,500</b><br>Total to repay: <b>₦13,000</b><br>Due date: <b>19 Dec 2026</b><br>Late fee: ₦500 per day</div>${stamp}</body>`,
  "09-permissions.png": `<body style="font-family:Arial;width:390px;margin:0"><div style="padding:16px;font-size:18px">Kobo Bridge needs permission to:</div><div style="padding:0 16px;line-height:2.2">☑ Read your contacts<br>☑ Access photos and media<br>☑ Read call logs<br>☑ Read SMS</div><div style="margin:16px;padding:12px;background:#0a7;color:#fff;text-align:center">Allow all</div>${stamp}</body>`,
};

const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 520 } });
for (const [f, html] of Object.entries(shots)) { await pg.setContent(html); await pg.screenshot({ path: `fixtures/sample10/${f}` }); }
await b.close();
copyFileSync("fixtures/sample10/01-sms-okafor.png", "fixtures/sample10/10-dup-of-01.png");

writeFileSync("fixtures/sample10/ground-truth.json", JSON.stringify({
  note: "Prompt 3 quick set. loanDate=2026-12-12.",
  kinds: { "01-sms-okafor.png": "message", "02-wa-pastor.png": "message", "03-sms-tunde.png": "message", "04-wa-threat.png": "message", "05-sms-threat.png": "message", "06-calls-a.png": "call_log", "07-calls-b.png": "call_log", "08-loan-offer.png": "loan_offer", "09-permissions.png": "permission_screen", "10-dup-of-01.png": "message" },
  recipients: { "01-sms-okafor.png": "Mrs Okafor", "02-wa-pastor.png": "Pastor Ben", "03-sms-tunde.png": "Uncle Tunde" },
  datetimes: { "01-sms-okafor.png": "2026-12-12T21:41", "02-wa-pastor.png": "2026-12-13T08:20", "03-sms-tunde.png": "2026-12-13T16:05", "04-wa-threat.png": "2026-12-13T22:15", "05-sms-threat.png": "2026-12-14T07:05" },
  counts: { messages: 5, calls: 7, distinctContactsReached: 3, duplicates: 1, outsideHoursEvents: 8, incidents: 7 }, // msgs 21:41, 22:15, 07:05; calls 22:52, 22:41, 23:15, 06:10, 06:02
  expectCategories: { "01-sms-okafor.png": ["contact_shaming"], "02-wa-pastor.png": ["contact_shaming", "abusive_language"], "03-sms-tunde.png": ["contact_shaming"], "04-wa-threat.png": ["threat"], "05-sms-threat.png": ["threat"] },
  cost: { received: 8500, repay: 13000, days: 7, cost: 4500, simpleAnnualPct: 2760.5 },
}, null, 2));
console.log("rendered", Object.keys(shots).length + 1);
