"use client";
import { useState } from "react";
import { useView } from "@/lib/useView";
import { setTerms, setFeesShown, checkRegisterNow, retry } from "@/lib/store";
import { fmtDate, fmtWhen, ngn, pct } from "@/lib/format";
import { RULES_CHECKED_ON, STATUS_LINES, STATUS_NOTE, DISCLAIMER, OWE_LINE } from "@/lib/status";
import { Stat, RuleChip, RuleDrawer, btn, btnGhost, btnPrimary, card } from "@/components/ui";
import { NoCase } from "@/components/NoCase";
import type { RuleHit, TermsState } from "@/lib/view";
import type { RegisterResult } from "@/lib/register";

const REGISTER_URL = "https://fccpc.gov.ng/registration-of-digital-money-lenders/approvals-of-dmls/";
const field = "mt-1 w-full rounded-lg border border-fg/25 bg-transparent px-3 py-2 text-sm";
const num = (s: string) => { const n = Number(s.replace(/[,\s₦]/g, "")); return s.trim() === "" || !Number.isFinite(n) ? null : n; };

function registerShort(r: RegisterResult | null): { v: string; tone?: "warn" } {
  if (!r) return { v: "Not checked", tone: "warn" };
  if (r.kind === "listed") return { v: "Listed" };
  if (r.kind === "possible") return { v: "Possible match", tone: "warn" };
  if (r.kind === "other_list") return { v: { watchlist: "Watchlist", delisted: "Delisted", waiver_cbn: "CBN licensed" }[r.list], tone: "warn" };
  return { v: "Not found", tone: "warn" };
}

export default function CasePage() {
  const { app, view: v } = useView();
  const [open, setOpen] = useState<RuleHit | null>(null);
  const [regApp, setRegApp] = useState(""), [regCo, setRegCo] = useState("");
  if (!app.result || !v) return <NoCase />;
  const r = app.result;
  const c = v.cost?.result;
  const reg = registerShort(v.register);
  const t = app.terms;
  const edit = (p: Partial<TermsState>) => setTerms(p);

  return (
    <div className="space-y-6">
      <section role="note" className="rounded-xl border border-warn/60 bg-warn/10 p-4 text-sm">
        <div className="font-medium">Rules checked on {fmtWhen(RULES_CHECKED_ON)}</div>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 opacity-90">{STATUS_LINES.map((l) => <li key={l}>{l}</li>)}</ul>
        <p className="mt-1 text-xs opacity-70">{STATUS_NOTE}</p>
      </section>

      <header>
        <h1 className="font-serif text-3xl sm:text-4xl">Your case{app.form.app ? <span className="opacity-60"> · {app.form.app}</span> : null}</h1>
        <p className="mt-1 text-sm opacity-80">{OWE_LINE}</p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Incidents" value={v.incidents.length} sub={`${v.counts.messages} messages, ${v.counts.calls} calls`} />
        <Stat label="Contacts reached" value={v.counts.distinctContactsReached} sub={v.counts.unnamedContactMessages ? `+ ${v.counts.unnamedContactMessages} message${v.counts.unnamedContactMessages === 1 ? "" : "s"} to people not named yet` : "different people"} />
        <Stat label="Days of harassment" value={v.counts.daysSpan} sub={v.counts.outsideHoursEvents ? `${v.counts.outsideHoursEvents} contacts before 8am or after 8pm` : undefined} />
        <Stat label="True cost a year" value={c?.ok ? pct(c.simpleAnnual) : "—"} tone={c?.ok ? "severe" : undefined} sub={c?.ok ? (v.cost?.confirmed ? "simple rate, confirmed" : "check the loan terms below") : c ? "needs loan terms" : "no loan offer found"} />
        <Stat label="Register" value={reg.v} tone={reg.tone} sub="FCCPC list of approved lenders" />
      </section>

      {(r.duplicates.length > 0 || r.numberRepairs.length > 0 || r.unclassified.length > 0 || r.failures.length > 0) && (
        <section className={`${card} text-sm`}>
          <h2 className="font-medium">What Aabo adjusted</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 opacity-90">
            {r.duplicates.length > 0 && <li>{r.duplicates.length} duplicate screenshot{r.duplicates.length === 1 ? " was" : "s were"} merged so nothing is counted twice.</li>}
            {r.numberRepairs.map((n) => <li key={n.from}>A phone number looked mis-read and was matched to another seen in your case: <span className="font-mono">{n.from}</span> → <span className="font-mono">{n.to}</span>. Check it against your screenshot.</li>)}
            {r.failures.length > 0 && <li>{r.failures.length} screenshot{r.failures.length === 1 ? "" : "s"} couldn&apos;t be read and {r.failures.length === 1 ? "is" : "are"} left out.</li>}
            {r.unclassified.length > 0 && <li>{r.unclassified.length} incident{r.unclassified.length === 1 ? "" : "s"} couldn&apos;t be sorted into categories.</li>}
          </ul>
          {(r.failures.length > 0 || r.unclassified.length > 0) && <button className={`${btnGhost} mt-3`} onClick={retry}>Try again for the missing ones</button>}
        </section>
      )}

      <section className={card}>
        <h2 className="font-serif text-2xl">What the loan really cost</h2>
        {!t ? (
          <p className="mt-2 text-sm opacity-80">No loan offer screenshot was found, so the true cost can&apos;t be worked out. Add a screenshot of the loan offer or agreement (the screen showing the amount and what you repay) and run again.</p>
        ) : (
          <>
            <p className="mt-1 text-sm opacity-80">These numbers were read from your loan offer by a model. <strong>Check each one against your screenshot</strong>; Aabo works out the cost from what you confirm.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="text-sm">Amount you applied for (₦)<input className={field} inputMode="numeric" value={t.applied ?? ""} onChange={(e) => edit({ applied: num(e.target.value) })} /></label>
              <label className="text-sm">Amount you actually received (₦)<input className={field} inputMode="numeric" value={t.received ?? ""} onChange={(e) => edit({ received: num(e.target.value) })} /></label>
              <label className="text-sm">Total you must repay (₦)<input className={field} inputMode="numeric" value={t.total ?? ""} onChange={(e) => edit({ total: num(e.target.value) })} /></label>
              <label className="text-sm">Date you received it<input type="date" className={field} value={t.loanDate} onChange={(e) => edit({ loanDate: e.target.value })} /></label>
              <label className="text-sm">Date it was due<input type="date" className={field} value={t.dueDate} onChange={(e) => edit({ dueDate: e.target.value })} /></label>
              <div className="flex items-end"><button className={btnPrimary} disabled={!c?.ok || v.cost?.confirmed} onClick={() => setTerms({ confirmed: true })}>{v.cost?.confirmed ? "Confirmed ✓" : "These are right"}</button></div>
            </div>
            {c && !c.ok && <p role="alert" className="mt-3 text-sm text-warn">{c.reason}</p>}
            {c?.ok && (
              <div className="mt-5">
                <div className="font-serif text-3xl sm:text-4xl">{ngn(c.received)} received → {ngn(c.totalRepay)} repaid in {c.days} day{c.days === 1 ? "" : "s"}</div>
                <p className="mt-1 text-lg">That is <strong className="text-severe">{pct(c.simpleAnnual)} a year</strong> as a simple rate, and the cost was {ngn(c.cost)} ({pct(c.periodRate, 1)} in {c.days} days).</p>
                <ol className="mt-4 divide-y divide-fg/10 rounded-lg border border-fg/15 text-sm">
                  {c.steps.map((s) => (
                    <li key={s.label} className="grid gap-1 px-3 py-2 sm:grid-cols-[1fr_1fr_auto]"><span className="font-medium">{s.label}</span><span className="opacity-70">{s.formula}</span><span className="text-right font-medium tabular-nums">{s.value}</span></li>
                  ))}
                </ol>
                {c.note && <p className="mt-2 text-xs opacity-70">{c.note}</p>}
              </div>
            )}
            <fieldset className="mt-5 text-sm">
              <legend className="font-medium">Did the offer screen show the fees and the total to repay before you borrowed?</legend>
              <div className="mt-2 flex gap-2">
                {(["yes", "no"] as const).map((a) => <button key={a} aria-pressed={app.feesShown === a} className={`${btn} border ${app.feesShown === a ? "border-accent bg-accent/15 text-accent" : "border-fg/25"}`} onClick={() => setFeesShown(a)}>{a === "yes" ? "Yes, it did" : "No, it did not"}</button>)}
              </div>
            </fieldset>
          </>
        )}
      </section>

      <section className={card}>
        <h2 className="font-serif text-2xl">Is the lender on the official register?</h2>
        {v.register ? (
          <p className="mt-2 text-lg">{v.register.message}</p>
        ) : (
          <div className="mt-2 text-sm">
            <p className="opacity-80">You didn&apos;t give an app or company name, so Aabo couldn&apos;t check. Enter one:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input className={`${field} max-w-xs`} placeholder="App name" value={regApp} onChange={(e) => setRegApp(e.target.value)} />
              <input className={`${field} max-w-xs`} placeholder="Company name (optional)" value={regCo} onChange={(e) => setRegCo(e.target.value)} />
              <button className={btnPrimary} disabled={!regApp.trim() && !regCo.trim()} onClick={() => checkRegisterNow(regApp.trim(), regCo.trim())}>Check</button>
            </div>
          </div>
        )}
        <p className="mt-2 text-xs opacity-70">Compared with a snapshot of the FCCPC&apos;s published list taken on 16 Dec 2026. <a className="text-accent underline" href={REGISTER_URL} target="_blank" rel="noopener noreferrer">Official FCCPC page ↗</a>. Aabo doesn&apos;t say whether a lender is legal; the regulators decide.</p>
      </section>

      {v.caseHits.length > 0 && (
        <section className={card}>
          <h2 className="font-serif text-2xl">Rules that may apply to the loan itself</h2>
          <ul className="mt-3 space-y-3 text-sm">{v.caseHits.map((h) => <li key={h.rule.id} className="flex flex-wrap items-start gap-2"><RuleChip hit={h} onOpen={setOpen} /><span className="min-w-0 flex-1">{h.reason}</span></li>)}</ul>
        </section>
      )}

      {v.complaint && (
        <section className={card}>
          <h2 className="font-serif text-2xl">Your complaint clock</h2>
          <p className="mt-1 text-sm opacity-80">From your complaint to the lender on {fmtDate(v.complaint.complaintAt)}. The two documents give different timelines, so both are shown.</p>
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-lg border border-fg/15 p-3"><div className="font-medium">DEON Regulations, Reg. 22(d)</div><div>Resolve within 24 hours ({fmtDate(v.complaint.regulations.resolveBy24h)}), or state a timeframe of no more than 48 hours ({fmtDate(v.complaint.regulations.maxBy48h)}).</div></div>
            <div className="rounded-lg border border-fg/15 p-3"><div className="font-medium">DEON Guidelines, paras 43 to 45</div><div>First response within 48 hours; if not resolved, written notice and resolution within 14 days ({fmtDate(v.complaint.guidelines.fullyResolvedBy14d)}); then you may escalate to the FCCPC.</div></div>
          </div>
          <p className="mt-3 text-sm">Earliest date to write to the FCCPC (the later of the two): <strong>{fmtDate(v.complaint.earliestEscalation.conservative)}</strong>.</p>
        </section>
      )}

      <p className="text-xs opacity-70">{DISCLAIMER}</p>
      <RuleDrawer hit={open} onClose={() => setOpen(null)} />
    </div>
  );
}
