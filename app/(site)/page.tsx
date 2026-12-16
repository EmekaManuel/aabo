import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { listRules } from "@/lib/rules";
import { parseRegister, humanDate } from "@/lib/register";
import { DISCLAIMER, OWE_LINE, STATUS_LINES, RULES_CHECKED_ON } from "@/lib/status";
import { fmtWhen } from "@/lib/format";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Eyebrow, Status, CodeBlock, LogoMark } from "@/components/ds/primitives";
import { HeroWindow } from "@/components/site/HeroWindow";
import { StartModal } from "@/components/site/StartModal";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { HeroCtas } from "@/components/site/HeroCtas";

import { siteSources, REGISTER_URL } from "@/lib/sources";

function Section({ id, n, eyebrow, title, lead, children }: { id: string; n: string; eyebrow: string; title: ReactNode; lead?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 border-t border-line">
      <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-3xl">
          <Eyebrow><span className="text-fg-2">{n}</span> <span className="mx-1.5 text-line-strong">/</span> {eyebrow}</Eyebrow>
          <h2 className="t-display mt-4 text-fg">{title}</h2>
          {lead && <p className="t-body-lg mt-4 max-w-2xl text-fg-2">{lead}</p>}
        </div>
        <div className="mt-10 sm:mt-12">{children}</div>
      </div>
    </section>
  );
}
const Sample = () => <span className="rounded-[3px] border border-line px-1 font-mono text-[10px] tracking-[0.06em] text-fg-3">SAMPLE</span>;

function Phone({ who, meta, children, tone, note }: { who: string; meta: string; children: ReactNode; tone?: "severe" | "warn"; note?: ReactNode }) {
  return (
    <div className="panel flex flex-col p-4">
      <div className="flex items-center gap-2.5 border-b border-line pb-3">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-surface-2 text-fg-3"><Icon name="message" size={15} /></span>
        <div className="min-w-0 flex-1"><div className="truncate text-[13.5px] font-medium text-fg">{who}</div><div className="font-mono text-[11px] text-fg-3">{meta}</div></div>
        <Sample />
      </div>
      <div className="mt-3">{children}</div>
      {note && <div className="mt-3 flex-1 font-mono text-[11.5px] leading-relaxed text-fg-3">{note}</div>}
      {tone && <div className="mt-3">{tone === "severe" ? <Status tone="severe" icon="alert" size="sm">High · Contact shaming</Status> : <Status tone="warn" icon="alert" size="sm">Threat · False claim</Status>}</div>}
    </div>
  );
}
const Bubble = ({ children }: { children: ReactNode }) => <p className="rounded-xl rounded-tl-sm bg-surface-2 px-3 py-2 text-[13.5px] leading-relaxed text-fg">{children}</p>;

function Step({ n, icon, title, body, children }: { n: string; icon: IconName; title: string; body: string; children: ReactNode }) {
  return (
    <div className="panel flex flex-col overflow-hidden p-0">
      <div className="p-5">
        <div className="flex items-center justify-between"><span className="grid h-8 w-8 place-items-center rounded-md border border-line bg-surface-2 text-fg-2"><Icon name={icon} size={16} /></span><span className="font-mono text-[12px] text-fg-3">{n}</span></div>
        <h3 className="t-title mt-4 text-fg">{title}</h3>
        <p className="mt-1.5 text-[13.5px] text-fg-2">{body}</p>
      </div>
      <div className="mt-auto border-t border-line bg-surface-2/40 p-4">{children}</div>
    </div>
  );
}

const FAQ: [string, ReactNode][] = [
  ["Is this legal advice?", <>No. {DISCLAIMER} Aabo shows which rules <em>may</em> apply, with the exact words and the official source, so you can complain with confidence. The regulators decide whether a rule was broken.</>],
  ["Will Aabo help me stop paying the loan?", <>No. {OWE_LINE} Aabo is about how you are being treated, not about the debt. Ask Aabo will say this every time.</>],
  ["Where do my screenshots go?", <>They open in your browser and are sent one at a time to our server, which passes them to Fireworks to be read. Nothing is written to a database or disk, and server logs hold only timings and token counts, never content. Press “Delete everything” or close the tab and it is gone.</>],
  ["What if my lender is on the FCCPC register?", <>The rules on collection still apply to listed lenders. Aabo states the register result in plain words: “Listed”, “Possible match”, or “Not found on the FCCPC register as of {humanDate(RULES_CHECKED_ON)}”. It never labels the lender; the regulators decide.</>],
  ["Can I use the recovery agent's WhatsApp chat?", <>Yes. In WhatsApp, open the chat, tap Export chat, and add the .zip. Code reads it in your browser, you choose which person is the agent, and only their messages and missed calls go into your case. Photos inside the export are read like screenshots.</>],
  ["Can I ask in Pidgin, Yoruba, Igbo or Hausa?", <>Yes. Ask Aabo answers in the language you choose, and also writes the same answer in English. Code checks the English copy for invented rules, numbers and labels for the lender, and you can open it under every answer. The translations are written by a model and have not been checked by a native speaker.</>],
  ["How does someone know the evidence wasn't edited?", <>Every evidence pack carries a fingerprint of the original files on its cover. Anyone can drop the PDF and the originals into <a className="underline decoration-line-strong underline-offset-2" href="/verify">Check an evidence pack</a>; it runs in the browser and shows which files match. It proves the files weren&apos;t changed after the pack was made, not when the screenshots were taken.</>],
  ["What can't Aabo do yet?", <>It can&apos;t read HEIC photos in most browsers (save them as PNG or JPEG). It reads what is visible, so a blurry screenshot may come back “unsure” for you to check. It doesn&apos;t send anything for you: every letter is yours to edit and send. The NDPC&apos;s complaints address isn&apos;t confirmed yet, so you enter it.</>],
];

export default function Landing() {
  const rules = listRules();
  const reg = parseRegister(readFileSync(join(process.cwd(), "data", "register.csv"), "utf8"));
  const c = (s: string) => reg.filter((r) => r.status === s).length;
  const show = ["deon-21a", "ndpa-lawful-basis", "deon-22"].map((id) => rules.find((r) => r.id === id)).filter((r) => !!r);
  const sources = siteSources();

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <StartModal />

      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[560px] rule-dots opacity-60 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
        <div className="relative mx-auto max-w-[1200px] px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <a href="#rules" className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[12.5px] text-fg-2 transition hover:text-fg">
              <span className="h-1.5 w-1.5 rounded-full bg-ok" />For loan-app borrowers in Nigeria<span className="hidden text-line-strong sm:inline">·</span><span className="hidden font-mono text-[11.5px] text-fg-3 sm:inline">rules checked {fmtWhen(RULES_CHECKED_ON)}</span>
            </a>
            <h1 className="t-hero mt-6 text-balance text-fg">Owe money,<br className="hidden sm:block" /> not your <span className="accent-word">dignity.</span></h1>
            <p className="t-body-lg mx-auto mt-5 max-w-xl text-fg-2">When a loan app shames you to your contacts, Aabo turns the screenshots into a dated, cited evidence pack and complaints ready to send. In seconds. Nothing is stored.</p>
            <HeroCtas />
            <a href="#nexus" className="group mx-auto mt-7 flex w-fit max-w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[12.5px] text-fg-3 transition hover:text-fg-2">
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-ok live-dot" />Powered by <span className="font-medium text-fg">Fireworks Nexus</span></span>
              <span className="text-line-strong">·</span>
              <span className="font-mono text-[11.5px]">model: &quot;auto&quot;</span>
              <span className="hidden text-line-strong sm:inline">·</span>
              <span className="hidden sm:inline">picks the model for every step</span>
              <Icon name="arrow-right" size={12} className="transition group-hover:translate-x-0.5" />
            </a>
          </div>

          <dl className="mx-auto mt-14 grid max-w-5xl grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {[
              [String(rules.length), "verified rules", "Each quote checked against the official text."],
              [reg.length.toLocaleString(), "lenders on the register", `FCCPC snapshot, ${humanDate(reg[0]?.snapshot_date ?? RULES_CHECKED_ON)}.`],
              ["15.0s", "whole sample case", "38 model calls routed by Nexus Auto, up to 20 at once."],
              ["0", "files stored", "No database. One button deletes everything."],
            ].map(([v, l, s]) => (
              <div key={l} className="bg-surface px-5 py-4 text-left">
                <dt className="flex items-baseline gap-2"><span className="font-mono text-[26px] leading-none tracking-[-0.02em] text-fg">{v}</span><span className="text-[13.5px] font-medium text-fg">{l}</span></dt>
                <dd className="mt-1.5 text-[12.5px] text-fg-3">{s}</dd>
              </div>
            ))}
          </dl>

          <div className="mx-auto mt-10 max-w-[1040px]"><HeroWindow /></div>
        </div>
      </section>

      {/* ---------- 01 Problem ---------- */}
      <Section id="problem" n="01" eyebrow="The problem" title={<>A late repayment shouldn&apos;t reach your <span className="accent-word">family</span> chat.</>}
        lead="When a repayment is late, some lenders message the borrower's contacts calling them a thief, send threats, and call again and again. Most people don't know which rules protect them, what to keep, or who to write to.">
        <div className="grid gap-4 md:grid-cols-3">
          <Phone who="Mrs Okafor" meta="SMS to a contact · 10 Dec, 9:41 PM" tone="severe" note={<>1 of 12 messages like this.<br />Sent to 9 different people in Chidi&apos;s contacts over 6 days.</>}><Bubble>Chidi Eze is a thief. He took money from Kobo Bridge and refuses to pay. We go disgrace am.</Bubble></Phone>
          <Phone who="Recovery Kobo Bridge" meta="WhatsApp to Chidi · 13 Dec, 10:15 PM" tone="warn" note={<>1 of 4 threats.<br />Others: posting his picture, coming to his house and office, telling his employer.</>}><Bubble>Chidi pay ₦13,000 today or police will arrest you. Your contacts will know.</Bubble></Phone>
          <div className="panel flex flex-col p-4">
            <div className="flex items-center gap-2.5 border-b border-line pb-3">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-surface-2 text-fg-3"><Icon name="phone" size={15} /></span>
              <div className="flex-1"><div className="text-[13.5px] font-medium text-fg">Recent calls</div><div className="font-mono text-[11px] text-fg-3">3 days</div></div><Sample />
            </div>
            <ul className="mt-2 flex-1 divide-y divide-line font-mono text-[12px]">
              {([["0805 111 2233", "22:41"], ["0806 222 3344", "22:38"], ["0805 111 2233", "22:30"], ["0809 333 4455", "21:57"], ["0813 444 5566", "07:02"]] as const).map(([num, t]) => <li key={t} className="flex items-center justify-between py-1.5 text-fg-2"><span className="flex items-center gap-2 text-severe-ink"><Icon name="phone" size={12} />{num}</span><span className="text-fg-3">missed · {t}</span></li>)}
            </ul>
            <div className="mt-3 flex items-baseline gap-2"><span className="font-mono text-[28px] leading-none text-fg">63</span><span className="text-[13px] text-fg-2">calls in 3 days, many after 10pm</span></div>
          </div>
        </div>
        <p className="mt-5 text-[12.5px] text-fg-3">Messages from the fictional sample case used throughout this page. Names and numbers are made up.</p>
      </Section>

      {/* ---------- 02 How it works ---------- */}
      <Section id="how" n="02" eyebrow="How it works" title={<>From a phone full of shame to a <span className="accent-word">folder</span> of evidence.</>}
        lead="Four steps. The slow, confusing part (reading every screenshot, dating it, finding the rule) is what Aabo does in seconds.">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Step n="01" icon="upload" title="Drop your screenshots" body="Messages to your contacts, threats, call logs, the loan offer, the permission screen, and the agent's WhatsApp chat export. As many as you have.">
            <div className="flex -space-x-3">{["m01-mrs-okafor", "t01-police", "c01-calls", "l01-loan-offer", "p01-permissions"].map((f, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f} src={`/sample-case/${f}.png`} alt="" loading="lazy" className="h-16 w-12 rounded-[4px] border border-line object-cover object-top" style={{ transform: `rotate(${(i - 2) * 4}deg)` }} />))}</div>
          </Step>
          <Step n="02" icon="layers" title="Read in parallel" body="Each screenshot is its own request through Fireworks Nexus Auto. Duplicates are merged, numbers repaired, everything dated.">
            <ul className="space-y-1 font-mono text-[11.5px] text-fg-3">
              {[["m01-mrs-okafor", "message"], ["c01-calls", "call_log · 5"], ["l01-loan-offer", "loan_offer"], ["d01-exact-copy", "duplicate"]].map(([f, k], i) => (
                <li key={f} className="flex items-center gap-2"><Icon name={i === 3 ? "minus-circle" : "check"} size={12} className={i === 3 ? "text-fg-3" : "text-ok-ink"} /><span className="flex-1 truncate">{f}</span><span>{k}</span></li>))}
            </ul>
          </Step>
          <Step n="03" icon="book" title="Matched to verified rules" body="The model may only pick rules from Aabo's library. Code checks every id, and each one opens to the exact quote and the official PDF.">
            <div className="flex flex-wrap gap-1.5">{["Reg. 21(a)", "s. 25(1)(a)", "Form 001, item 15", "Reg. 22(d)"].map((r) => <span key={r} className="inline-flex h-6 items-center gap-1 rounded-full border border-ok/35 bg-ok-soft px-2 text-[11.5px] font-medium text-ok-ink"><Icon name="book" size={11} />{r}</span>)}</div>
          </Step>
          <Step n="04" icon="send" title="Complain, in order" body="A letter to the lender, the FCCPC escalation, an NDPC complaint, and a calm message for your contacts in English and Pidgin.">
            <ul className="space-y-1.5 text-[12px]">
              <li className="flex items-center justify-between"><span className="text-fg-2">1 · Lender</span><Status tone="ok" size="sm">Ready</Status></li>
              <li className="flex items-center justify-between"><span className="text-fg-2">2 · FCCPC</span><Status tone="warn" icon="lock" size="sm">Locked until 14 days</Status></li>
              <li className="flex items-center justify-between"><span className="text-fg-2">4 · Contacts</span><Status tone="ok" size="sm">Ready</Status></li>
            </ul>
          </Step>
        </div>
      </Section>

      {/* ---------- 03 Mechanism ---------- */}
      <Section id="mechanism" n="03" eyebrow="The core idea" title={<>Code decides. Models <span className="accent-word">suggest.</span></>}
        lead="A model never writes a number, a date or a section into your letters. It writes placeholders; code fills them from your case and the verified library, then rejects anything that slipped through.">
        <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <div className="panel p-5"><Eyebrow>Models do</Eyebrow><ul className="mt-3 space-y-2 text-[13.5px] text-fg-2">{["Read each screenshot", "Sort incidents: shaming, threat, false claim…", "Pick rules, only from the library", "Write the wording of letters and answers"].map((x) => <li key={x} className="flex gap-2"><Icon name="sparkle" size={14} className="mt-1 shrink-0 text-fg-3" />{x}</li>)}</ul></div>
            <div className="panel p-5"><Eyebrow>Code does</Eyebrow><ul className="mt-3 space-y-2 text-[13.5px] text-fg-2">{["Counts, dates and days of harassment", "Complaint deadlines and the FCCPC date", "The register check and the true cost", "Every number and citation in your letters"].map((x) => <li key={x} className="flex gap-2"><Icon name="check" size={14} className="mt-1 shrink-0 text-ok-ink" />{x}</li>)}</ul></div>
          </div>
          <div className="flex flex-col gap-3">
            <CodeBlock title="model writes">{`Between {{FIRST_DATE}} and {{LAST_DATE}}, {{COMPANY}} sent
messages about my loan to {{CONTACTS_REACHED}} in my contacts.
I ask you to resolve this within the time set by {{CITE:deon-22}}.`}</CodeBlock>
            <div className="flex items-center gap-2 px-1 font-mono text-[11.5px] text-fg-3"><Icon name="chevron-down" size={13} />code fills, then checks: no stray digits, no unknown rule, no labels for the lender</div>
            <CodeBlock title="you send">{`Between 10 Dec 2026 and 15 Dec 2026, Kobo Bridge Limited sent
messages about my loan to 9 different people in my contacts.
I ask you to resolve this within the time set by
DEON Consumer Lending Regulations 2025, Reg. 22(d).`}</CodeBlock>
          </div>
        </div>
      </Section>

      {/* ---------- 04 Evidence ---------- */}
      <Section id="rules" n="04" eyebrow="The evidence" title={<>Every claim has a <span className="accent-word">source.</span></>}
        lead={`Aabo cites only rules from a curated library. A rule ships only after a person has checked its quote against the official PDF. ${rules.length} rules pass that bar today.`}>
        <div className="grid gap-4 lg:grid-cols-3">
          {show.map((r) => (
            <a key={r!.id} href={r!.url} target="_blank" rel="noopener noreferrer" className="panel group flex flex-col p-5 transition hover:border-line-strong/60">
              <div className="flex items-center justify-between gap-2"><span className="font-mono text-[12px] text-fg-3">{r!.section}</span><Status tone="ok" size="sm">Verified</Status></div>
              <h3 className="t-title mt-3 text-fg">{r!.title}</h3>
              <blockquote className="mt-3 flex-1 border-l border-line-strong/60 pl-3 text-[13.5px] italic leading-relaxed text-fg-2">“{r!.quote}”</blockquote>
              <div className="mt-4 flex items-center justify-between text-[12px] text-fg-3"><span className="truncate">{r!.source}</span><Icon name="arrow-up-right" size={14} className="shrink-0 group-hover:text-fg" /></div>
            </a>
          ))}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="panel p-5 lg:col-span-1">
            <div className="flex items-center justify-between"><Eyebrow>True cost</Eyebrow><Sample /></div>
            <div className="mt-3 flex items-baseline gap-2"><span className="t-stat text-fg">2,761%</span><span className="text-fg-2">a year</span></div>
            <dl className="mt-4 divide-y divide-line font-mono text-[12.5px]">
              {[["Applied for", "₦10,000"], ["Received", "₦8,500"], ["Repay in 7 days", "₦13,000"], ["Cost", "₦4,500 = 52.9%"], ["× 365 ÷ 7", "≈ 2,761% simple"]].map(([k, v]) => <div key={k} className="flex justify-between py-1.5"><dt className="text-fg-3">{k}</dt><dd className="text-fg">{v}</dd></div>)}
            </dl>
            <p className="mt-3 text-[12px] text-fg-3">Calculated by code from what you confirm, with every step shown.</p>
          </div>
          <div className="panel p-5">
            <Eyebrow>Complaint clock</Eyebrow>
            <ol className="relative mt-4 space-y-4 border-l border-line pl-5">
              {[["Day 0", "You complain to the lender first", "Reg. 22 and Guidelines para 43"], ["24 to 48 hours", "The lender should resolve it, or set a time of at most 48 hours", "Reg. 22(d)"], ["14 days", "If still unresolved: written notice and resolution", "Guidelines paras 43 to 45"], ["Then", "You may write to the FCCPC. Aabo shows the earliest date", "Reg. 26"]].map(([d, t, s], i) => (
                <li key={d} className="relative"><span className={`absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-surface ${i === 3 ? "bg-ok" : "bg-line-strong"}`} /><div className="font-mono text-[11.5px] text-fg-3">{d}</div><div className="text-[13.5px] text-fg">{t}</div><div className="font-mono text-[11px] text-fg-3">{s}</div></li>))}
            </ol>
          </div>
          <div className="panel p-5">
            <Eyebrow>Lender register</Eyebrow>
            <div className="mt-3 flex items-baseline gap-2"><span className="t-stat text-fg">{reg.length}</span><span className="text-fg-2">entries</span></div>
            <ul className="mt-4 space-y-2 text-[13px]">
              {([["Full approval", c("full"), "ok"], ["Conditional", c("conditional"), "ok"], ["Watchlist", c("watchlist"), "warn"], ["Delisted", c("delisted"), "severe"], ["CBN licensed", c("waiver_cbn"), "neutral"]] as const).map(([l, n, t]) => (
                <li key={l} className="flex items-center gap-3"><span className="w-24 text-fg-2">{l}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"><span className={`block h-full rounded-full ${t === "ok" ? "bg-ok" : t === "warn" ? "bg-warn" : t === "severe" ? "bg-severe" : "bg-fg-3"}`} style={{ width: `${(n / reg.length) * 100}%` }} /></span><span className="w-8 text-right font-mono text-[12px] text-fg">{n}</span></li>))}
            </ul>
            <p className="mt-4 text-[12px] text-fg-3">Snapshot of the <a className="underline decoration-line-strong underline-offset-2 hover:text-fg" href={REGISTER_URL} target="_blank" rel="noopener noreferrer">official FCCPC page</a>, {humanDate(reg[0]?.snapshot_date ?? RULES_CHECKED_ON)}. Matching is fuzzy, and “possible” matches ask you to confirm.</p>
          </div>
        </div>
      </Section>

      {/* ---------- 05 Nexus ---------- */}
      <Section id="nexus" n="05" eyebrow="Built on Fireworks Nexus" title={<>38 model calls. <span className="accent-word">15</span> seconds.</>}
        lead="Every model call in Aabo is its own request with model “auto”, so Nexus routes each one. The Routing panel shows, live, which model served each purpose, with latency, tokens per second and cost.">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="panel overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-line px-5 py-3"><span className="t-label text-fg">Routing · sample case</span><span className="font-mono text-[11px] text-fg-3">measured 16 Dec 2026</span></div>
            <table className="w-full text-[13px]">
              <thead><tr className="text-left"><th className="t-eyebrow px-5 py-2.5 font-medium">Purpose</th><th className="t-eyebrow px-3 py-2.5 text-right font-medium">Calls</th><th className="t-eyebrow hidden px-3 py-2.5 font-medium sm:table-cell">How</th></tr></thead>
              <tbody className="divide-y divide-line">
                {[["screenshot_read", "33", "in parallel, one per image"], ["incident_classify", "3", "batched incidents"], ["terms_extract", "1", "alongside classify"], ["rule_match", "1", "library ids only"], ["draft_docs", "4", "placeholders only"], ["ask", "per question", "with tool calls"]].map(([p, n, h]) => (
                  <tr key={p}><td className="px-5 py-2.5 font-mono text-[12.5px] text-fg">{p}</td><td className="px-3 py-2.5 text-right font-mono text-[12.5px] text-fg-2">{n}</td><td className="hidden px-3 py-2.5 text-fg-3 sm:table-cell">{h}</td></tr>))}
              </tbody>
            </table>
            <div className="grid grid-cols-3 divide-x divide-line border-t border-line">
              {[["15.0s", "sample case, end to end"], ["7.7s", "33 screenshots read"], ["4×", "fewer tokens per read"]].map(([v, l]) => <div key={l} className="px-5 py-4"><div className="font-mono text-[22px] leading-none text-fg">{v}</div><div className="mt-1.5 text-[12px] text-fg-3">{l}</div></div>)}
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <CodeBlock title="lib/nexus.ts">{`const res = await client.chat.completions.create({
  model: "auto",            // Nexus picks the model
  messages,
  reasoning_effort: "none", // extraction steps only
});
log({ purpose, model: res.model, latency_ms,
      tokens_in, tokens_out, est_cost_usd }); // never content`}</CodeBlock>
            <p className="px-1 text-[13px] text-fg-2">Switching reasoning off for extraction cut output from about 570 to 141 tokens per screenshot, with the same accuracy on our ground-truth tests. On our runs Auto chose <span className="font-mono text-[12px] text-fg">deepseek-v4p1-flash</span> for most calls and <span className="font-mono text-[12px] text-fg">glm-5p3</span> for a few. The panel shows whatever each response reports.</p>
          </div>
        </div>
      </Section>

      {/* ---------- 06 Trust ---------- */}
      <Section id="trust" n="06" eyebrow="Trust" title={<>Fair to you. Fair to <span className="accent-word">lenders.</span></>}
        lead="Aabo is built to be believed by a regulator, so it is careful about what it says, and honest about where your data goes.">
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="panel p-5"><Eyebrow>Aabo does</Eyebrow><ul className="mt-3 space-y-2.5 text-[13.5px] text-fg-2">{["Organise your evidence by date, with file hashes", "Show rules that may apply, with exact quotes", "Check the lender against the FCCPC register", "Work out what the loan really cost", "Draft complaints for you to edit and send"].map((x) => <li key={x} className="flex gap-2"><Icon name="check" size={14} className="mt-1 shrink-0 text-ok-ink" />{x}</li>)}</ul></div>
          <div className="panel p-5"><Eyebrow>Aabo does not</Eyebrow><ul className="mt-3 space-y-2.5 text-[13.5px] text-fg-2">{["Give legal advice", "Help anyone avoid repaying a debt", "Judge a lender: the regulators decide", "Invent law: unknown rule ids are rejected", "Send anything on your behalf"].map((x) => <li key={x} className="flex gap-2"><Icon name="x" size={14} className="mt-1 shrink-0 text-fg-3" />{x}</li>)}</ul></div>
          <div className="panel p-5">
            <Eyebrow>Where your screenshots go</Eyebrow>
            <ol className="mt-4 space-y-3">
              {([["image", "Your browser", "Resized, hashed, kept in this tab only"], ["lock", "Aabo server", "Passes it on. No database, no disk, no content in logs"], ["route", "Fireworks", "Reads it and returns text"]] as const).map(([ic, t, d], i) => (
                <li key={t} className="flex gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-surface-2 text-fg-2"><Icon name={ic} size={15} /></span><div><div className="text-[13.5px] font-medium text-fg">{i + 1}. {t}</div><div className="text-[12.5px] text-fg-3">{d}</div></div></li>))}
            </ol>
          </div>
        </div>
        <div className="mt-4 panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><Eyebrow>Status of the rules</Eyebrow><span className="font-mono text-[11.5px] text-fg-3">checked {fmtWhen(RULES_CHECKED_ON)}</span></div>
          <ul className="mt-3 grid gap-x-8 gap-y-2 text-[13.5px] text-fg-2 md:grid-cols-2">{STATUS_LINES.map((l) => <li key={l} className="flex gap-2"><Icon name="dot" size={14} className="mt-1 shrink-0 text-fg-3" />{l}</li>)}</ul>
        </div>
      </Section>

      {/* ---------- 07 FAQ ---------- */}
      <Section id="faq" n="07" eyebrow="Questions" title={<>Plain <span className="accent-word">answers.</span></>}>
        <div className="max-w-3xl divide-y divide-line border-y border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[15px] font-medium text-fg [&::-webkit-details-marker]:hidden">{q}<Icon name="chevron-down" size={16} className="shrink-0 text-fg-3 transition group-open:rotate-180" /></summary>
              <p className="pb-5 pr-8 text-[14px] leading-relaxed text-fg-2">{a}</p>
            </details>
          ))}
        </div>
      </Section>

      {/* ---------- 08 Start ---------- */}
      <section id="begin" className="border-t border-line">
        <div className="relative mx-auto max-w-[1200px] px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-fg"><LogoMark size={24} /></span>
            <h2 className="t-display mt-5 text-fg">Start your <span className="accent-word">case.</span></h2>
            <p className="t-body-lg mt-3 text-fg-2">Free. About a minute of your time. Harassment is not your fault, and you don&apos;t have to deal with it alone.</p>
            <HeroCtas keys={false} />
          </div>
        </div>
      </section>

      <SiteFooter sources={sources} />
    </div>
  );
}
