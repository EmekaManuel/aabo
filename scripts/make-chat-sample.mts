// Builds the fictional WhatsApp export used by "Or try a sample WhatsApp chat".
// Usage: pnpm exec tsx scripts/make-chat-sample.mts   -> public/sample-case/whatsapp-sample.zip
// Android export format. Every name is fictional and marked (sample). Deterministic (seeded).
import JSZip from "jszip";
import { writeFileSync } from "node:fs";

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const AGENT = "Recovery Kobo Bridge (sample)";
const ME = "Chidi (sample)";
const p2 = (n: number) => String(n).padStart(2, "0");

const DEMANDS = [
  "Your loan is overdue. Pay ₦13,000 today.", "Chidi pay your loan now", "Why you no dey pay? Pay now now.", "Pay today or we escalate.",
  "Your account is overdue by {d} days. Pay immediately.", "We are waiting for your payment.", "Pay before 12pm today.", "You collect money, you no wan pay?",
  "Reply this message and pay.", "Last warning. Pay ₦13,000 now.",
];
const THREATS = [
  "If you don't pay today, police will arrest you.", "We will send your picture to all your contacts as a debtor.", "Our field agents will come to your house and your office.",
  "We will call your employer and tell them you are a thief.", "We will post you on Facebook as a fraudster.", "Your family will know you are a thief today.",
];
const SHAMING = [
  "We have messaged your contacts. Everybody go know say you be thief.", "Your uncle and your pastor have received our message about you.", "We don call your boss. Pay now before e worse.",
];
const INSULTS = ["You are a useless man.", "Shameless thief.", "Idiot. Pay the money."];
const REPLIES = ["Please give me till Friday.", "I will pay, please stop messaging my family.", "Please stop calling at night.", "I have paid part of it.", "Why are you messaging my contacts?"];

const lines: string[] = ["10/12/2026, 08:02 - Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them."];
const say = (day: number, h: number, m: number, who: string, text: string) => lines.push(`${p2(day)}/12/2026, ${p2(h)}:${p2(m)} - ${who}: ${text}`);
const call = (day: number, h: number, m: number) => lines.push(`${p2(day)}/12/2026, ${p2(h)}:${p2(m)} - ${AGENT}: Missed voice call`);

for (let day = 10; day <= 16; day++) {
  const overdue = day - 9;
  const n = 18 + Math.floor(rnd() * 10) + overdue * 2;
  const times = Array.from({ length: n }, () => Math.floor(6 * 60 + rnd() * (17.5 * 60))).sort((a, b) => a - b); // 06:00 to 23:30
  for (const t of times) {
    const h = Math.floor(t / 60), m = t % 60, r = rnd();
    if (r < 0.25) call(day, h, m);
    else if (r < 0.62) say(day, h, m, AGENT, pick(DEMANDS).replace("{d}", String(overdue)));
    else if (r < 0.74) say(day, h, m, AGENT, pick(THREATS));
    else if (r < 0.8 && day >= 12) say(day, h, m, AGENT, pick(SHAMING));
    else if (r < 0.85) say(day, h, m, AGENT, pick(INSULTS));
    else say(day, h, m, ME, pick(REPLIES));
  }
}
lines.splice(2, 0, `10/12/2026, 08:15 - ${AGENT}: SAMPLE CHAT. Fictional lender and borrower, made for the Aabo demo.`);

const zip = new JSZip();
zip.file("WhatsApp Chat with Recovery Kobo Bridge (sample).txt", lines.join("\n") + "\n");
const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
writeFileSync("public/sample-case/whatsapp-sample.zip", buf);
console.log(`${lines.length} lines, ${lines.filter((l) => l.includes(AGENT + ":")).length} from the agent, ${lines.filter((l) => l.includes("Missed voice call")).length} missed calls, ${buf.length} bytes`);
