"use client";
import { useState } from "react";
import { useView } from "@/lib/useView";
import { setTerms, setFeesShown, checkRegisterNow, retry } from "@/lib/store";
import { fmtDate, fmtWhen, ngn, pct } from "@/lib/format";
import { RULES_CHECKED_ON, STATUS_LINES, STATUS_NOTE, OWE_LINE } from "@/lib/status";
import { RuleChip, RuleDrawer } from "@/components/ui";
import { NoCase } from "@/components/NoCase";
import { Icon } from "@/components/ds/Icon";
import { PageHeader, StatTile, Status, Banner, Panel, PanelHead, Field, Button, ButtonLink, Segmented, Eyebrow, type Tone } from "@/components/ds/primitives";
import type { RuleHit, TermsState } from "@/lib/view";
import type { RegisterResult } from "@/lib/register";

const REGISTER_URL = "https://fccpc.gov.ng/registration-of-digital-money-lenders/approvals-of-dmls/";
const num = (s: string) => { const n = Number(s.replace(/[,\s₦]/g, "")); return s.trim() === "" || !Number.isFinite(n) ? null : n; };

function registerStatus(r: RegisterResult | null): { word: string; tone: Tone } {
  if (!r) return { word: "Not checked", tone: "neutral" };
  if (r.kind === "listed") return { word: r.approval === "full" ? "Listed" : "Listed (conditional)", tone: "ok" };
  if (r.kind === "possible") return { word: "Possible match", tone: "warn" };
  if (r.kind === "other_list") return { word: { watchlist: "On watchlist", delisted: "Delisted", waiver_cbn: "CBN licensed" }[r.list], tone: r.list === "waiver_cbn" ? "neutral" : "warn" };
  return { word: "Not found", tone: "warn" };
}

export default function CasePage() {
  const { app, view: v } = useView();
  const [open, setOpen] = useState<RuleHit | null>(null);
  const [regApp, setRegApp] = useState(""), [regCo, setRegCo] = useState("");
  const [showStatus, setShowStatus] = useState(false);
  if (!app.result || !v) return <NoCase />;
  const r = app.result;
  const c = v.cost?.result;
  const reg = registerStatus(v.register);
  const t = app.terms;
  const edit = (p: Partial<TermsState>) => setTerms(p);
  const highCount = v.incidents.filter((i) => i.classification?.severity === "high").length;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={`Case · ${app.form.app || "Overview"}`} title="What happened, in numbers"
        lead={<>Counted and dated by code from your screenshots. {OWE_LINE}</>}
        actions={<><ButtonLink href="/timeline" icon="timeline">Timeline</ButtonLink><ButtonLink href="/documents" variant="primary" icon="file">Write complaints</ButtonLink></>} />

      <Banner tone="neutral" icon="book" title={`Rules checked on ${fmtWhen(RULES_CHECKED_ON)}`}
        action={<Button variant="ghost" onClick={() => setShowStatus((s) => !s)} iconRight={showStatus ? "chevron-down" : "chevron-right"}>{showStatus ? "Hide" : "Status"}</Button>}>
        {showStatus ? (<><ul className="mt-1 space-y-1">{STATUS_LINES.map((l) => <li key={l} className="flex gap-2"><Icon name="dot" size={14} className="mt-0.5 shrink-0" />{l}</li>)}</ul><p className="mt-2 text-[12px] text-fg-3">{STATUS_NOTE}</p></>)
          : <>{STATUS_LINES[2]} The Data Protection Act applies regardless.</>}
      </Banner>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatTile label="Incidents" value={v.incidents.length} sub={`${v.counts.messages} messages · ${v.counts.calls} calls`} status={highCount ? <Status tone="severe" icon="alert" size="sm">{highCount} high</Status> : undefined} />
        <StatTile label="Contacts reached" value={v.counts.distinctContactsReached} sub={v.counts.unnamedContactMessages ? `+ ${v.counts.unnamedContactMessages} to people not named yet` : "different people"} />
        <StatTile label="Days" value={v.counts.daysSpan} sub={v.counts.outsideHoursEvents ? `${v.counts.outsideHoursEvents} contacts before 8am or after 8pm` : "of harassment"} />
        <StatTile label="True cost a year" value={c?.ok ? pct(c.simpleAnnual) : "—"} sub={c?.ok ? "simple rate" : c ? "needs loan terms" : "no loan offer found"}
          status={c?.ok ? (v.cost?.confirmed ? <Status tone="ok" size="sm">Confirmed</Status> : <Status tone="warn" size="sm">Check terms</Status>) : undefined} />
        <StatTile label="FCCPC register" value={<span className="text-[26px] sm:text-[28px]">{reg.word}</span>} sub="list of approved lenders" status={<Status tone={reg.tone} size="sm">{reg.word}</Status>} />
      </section>

      {(r.duplicates.length > 0 || r.numberRepairs.length > 0 || r.unclassified.length > 0 || r.failures.length > 0) && (
        <Panel className="p-5 sm:p-6">
          <PanelHead eyebrow="Checked by code" title="What Aabo adjusted" right={(r.failures.length > 0 || r.unclassified.length > 0) ? <Button onClick={retry} icon="clock">Try the missing ones again</Button> : undefined} />
          <ul className="mt-4 space-y-2.5 text-[13.5px] text-fg-2">
            {r.duplicates.length > 0 && <li className="flex gap-2.5"><Icon name="layers" size={15} className="mt-0.5 shrink-0 text-fg-3" />{r.duplicates.length} duplicate screenshot{r.duplicates.length === 1 ? " was" : "s were"} merged so nothing is counted twice.</li>}
            {r.numberRepairs.map((n) => <li key={n.from} className="flex gap-2.5"><Icon name="phone" size={15} className="mt-0.5 shrink-0 text-fg-3" /><span>A phone number looked mis-read and was matched to one seen elsewhere in your case: <span className="font-mono text-[12.5px] text-fg">{n.from}</span> → <span className="font-mono text-[12.5px] text-fg">{n.to}</span>. Check it against your screenshot.</span></li>)}
            {r.failures.length > 0 && <li className="flex gap-2.5 text-warn-ink"><Icon name="alert" size={15} className="mt-0.5 shrink-0" />{r.failures.length} screenshot{r.failures.length === 1 ? "" : "s"} couldn&apos;t be read and {r.failures.length === 1 ? "is" : "are"} left out.</li>}
            {r.unclassified.length > 0 && <li className="flex gap-2.5 text-warn-ink"><Icon name="alert" size={15} className="mt-0.5 shrink-0" />{r.unclassified.length} incident{r.unclassified.length === 1 ? "" : "s"} couldn&apos;t be sorted into categories.</li>}
          </ul>
        </Panel>
      )}

      <Panel className="overflow-hidden p-0">
        <div className="border-b border-line p-5 sm:p-6"><PanelHead eyebrow="Calculated by code" title="What the loan really cost" right={c?.ok ? (v.cost?.confirmed ? <Status tone="ok">Terms confirmed</Status> : <Status tone="warn">Check the terms</Status>) : undefined} /></div>
        {!t ? (
          <p className="p-5 text-[14px] text-fg-2 sm:p-6">No loan offer screenshot was found, so the true cost can&apos;t be worked out. Add a screenshot of the loan offer (the screen with the amount and what you repay) and run again.</p>
        ) : (
          <div className="grid lg:grid-cols-[1fr_1.15fr]">
            <div className="border-line p-5 sm:p-6 lg:border-r">
              <p className="text-[13.5px] text-fg-2">Read from your loan offer by a model. <span className="text-fg">Check each one against your screenshot</span>; Aabo uses only what you confirm.</p>
              <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                <Field label="Amount applied for (₦)"><input className="field font-mono" inputMode="numeric" value={t.applied ?? ""} onChange={(e) => edit({ applied: num(e.target.value) })} /></Field>
                <Field label="Amount you received (₦)"><input className="field font-mono" inputMode="numeric" value={t.received ?? ""} onChange={(e) => edit({ received: num(e.target.value) })} /></Field>
                <Field label="Total to repay (₦)"><input className="field font-mono" inputMode="numeric" value={t.total ?? ""} onChange={(e) => edit({ total: num(e.target.value) })} /></Field>
                <Field label="Date you received it"><input type="date" className="field" value={t.loanDate} onChange={(e) => edit({ loanDate: e.target.value })} /></Field>
                <Field label="Date it was due"><input type="date" className="field" value={t.dueDate} onChange={(e) => edit({ dueDate: e.target.value })} /></Field>
                <div className="flex items-end"><Button variant="primary" size="lg" className="w-full" icon={v.cost?.confirmed ? "check" : undefined} disabled={!c?.ok || v.cost?.confirmed} onClick={() => setTerms({ confirmed: true })}>{v.cost?.confirmed ? "Confirmed" : "These are right"}</Button></div>
              </div>
              {c && !c.ok && <p role="alert" className="mt-3 flex gap-2 text-[13px] text-warn-ink"><Icon name="alert" size={14} className="mt-0.5 shrink-0" />{c.reason}</p>}
              <div className="mt-6">
                <span className="t-label mb-2 block text-fg-2">Did the offer screen show the fees and total before you borrowed?</span>
                <Segmented label="Fees shown before borrowing" value={app.feesShown} onChange={setFeesShown} options={[{ value: "yes", label: "Yes, it did" }, { value: "no", label: "No, it did not" }]} />
              </div>
            </div>
            <div className="bg-surface-2/40 p-5 sm:p-6">
              {c?.ok ? (
                <>
                  <Eyebrow>Simple annual rate</Eyebrow>
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-3"><span className="t-stat !text-[56px] text-fg">{pct(c.simpleAnnual)}</span><span className="text-[15px] text-fg-2">a year</span></div>
                  <p className="mt-3 text-[14px] text-fg-2"><span className="font-mono text-fg">{ngn(c.received)}</span> received → <span className="font-mono text-fg">{ngn(c.totalRepay)}</span> repaid in {c.days} day{c.days === 1 ? "" : "s"}. The loan cost <span className="font-mono text-fg">{ngn(c.cost)}</span>, which is {pct(c.periodRate, 1)} for {c.days} days.</p>
                  <ol className="mt-5 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                    {c.steps.map((s, i) => (
                      <li key={s.label} className="grid grid-cols-[20px_1fr_auto] items-baseline gap-x-3 px-3.5 py-2.5">
                        <span className="font-mono text-[11px] text-fg-3">{i + 1}</span>
                        <span><span className="text-[13px] text-fg">{s.label}</span><span className="block font-mono text-[11.5px] text-fg-3">{s.formula}</span></span>
                        <span className="font-mono text-[13px] text-fg">{s.value}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-3 font-mono text-[12px] text-fg-3">{pct(c.compoundAnnual)} if this loan were rolled over all year</p>
                  {c.note && <p className="mt-2 text-[12px] text-fg-3">{c.note}</p>}
                </>
              ) : <div className="grid h-full min-h-40 place-items-center text-center text-[13.5px] text-fg-3">Fill in the terms to see the true cost and every step of the working.</div>}
            </div>
          </div>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel className="p-5 sm:p-6">
          <PanelHead eyebrow="Register check" title="Is the lender on the official list?" right={<Status tone={reg.tone}>{reg.word}</Status>} />
          {v.register ? <p className="mt-4 text-[15px] leading-relaxed text-fg">{v.register.message}</p> : (
            <div className="mt-4">
              <p className="text-[13.5px] text-fg-2">You didn&apos;t give an app or company name, so Aabo couldn&apos;t check. Enter one:</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input className="field" aria-label="App name" placeholder="App name" value={regApp} onChange={(e) => setRegApp(e.target.value)} />
                <input className="field" aria-label="Company name" placeholder="Company (optional)" value={regCo} onChange={(e) => setRegCo(e.target.value)} />
                <Button variant="primary" className="!h-9" disabled={!regApp.trim() && !regCo.trim()} onClick={() => checkRegisterNow(regApp.trim(), regCo.trim())}>Check</Button>
              </div>
            </div>
          )}
          <p className="mt-4 border-t border-line pt-3 text-[12px] text-fg-3">Compared with a snapshot of the FCCPC&apos;s published list from 16 Dec 2026. <a className="text-fg-2 underline decoration-line-strong underline-offset-2 hover:text-fg" href={REGISTER_URL} target="_blank" rel="noopener noreferrer">Official FCCPC page ↗</a>. The regulators decide whether a lender may operate.</p>
        </Panel>

        {v.complaint ? (
          <Panel className="p-5 sm:p-6">
            <PanelHead eyebrow="Complaint clock" title={`From your complaint on ${fmtDate(v.complaint.complaintAt)}`} />
            <ol className="relative mt-5 space-y-4 border-l border-line pl-5">
              {[["Reg. 22(d)", "Resolve within 24 hours, or state a time of at most 48 hours", fmtDate(v.complaint.regulations.maxBy48h)], ["Guidelines paras 43 to 45", "If unresolved: written notice and resolution within 14 days", fmtDate(v.complaint.guidelines.fullyResolvedBy14d)], ["Reg. 26", "Earliest date to write to the FCCPC (the later of the two)", fmtDate(v.complaint.earliestEscalation.conservative)]].map(([s, d, when], i) => (
                <li key={s} className="relative"><span className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface ${i === 2 ? "bg-ok" : "bg-line-strong"}`} />
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-mono text-[11.5px] text-fg-3">{s}</span><span className="font-mono text-[13px] text-fg">{when}</span></div>
                  <div className="text-[13.5px] text-fg-2">{d}</div></li>))}
            </ol>
            <Button className="mt-5" icon="calendar" onClick={() => import("@/lib/ics").then((m) => m.downloadCalendar(v.complaint!.complaintAt, { lender: app.form.app || undefined }))}>Add reminders to my calendar</Button>
          </Panel>
        ) : (
          <Panel className="p-5 sm:p-6">
            <PanelHead eyebrow="Complaint clock" title="Not started yet" right={<Status tone="neutral" icon="clock">Waiting</Status>} />
            <p className="mt-4 text-[13.5px] text-fg-2">The rules ask you to complain to the lender first. Once you do, enter the date on the Documents page and Aabo will show when you can write to the FCCPC.</p>
            <ButtonLink href="/documents" className="mt-4" iconRight="arrow-right">Write to the lender</ButtonLink>
          </Panel>
        )}
      </div>

      {v.caseHits.length > 0 && (
        <Panel className="p-5 sm:p-6">
          <PanelHead eyebrow="From the verified library" title="Rules that may apply to the loan itself" />
          <ul className="mt-4 divide-y divide-line">{v.caseHits.map((h) => <li key={h.rule.id} className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0"><RuleChip hit={h} onOpen={setOpen} /><span className="min-w-0 flex-1 text-[13.5px] text-fg-2">{h.reason}</span></li>)}</ul>
        </Panel>
      )}
      <RuleDrawer hit={open} onClose={() => setOpen(null)} />
    </div>
  );
}
