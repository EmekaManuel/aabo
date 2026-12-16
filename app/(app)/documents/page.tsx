"use client";
import { useState, type ReactNode } from "react";
import { useView } from "@/lib/useView";
import { setDraftsState, addLog, fetchPost, setMask, setForm, getState } from "@/lib/store";
import { generateDraft } from "@/lib/draft-client";
import { listRules } from "@/lib/rules";
import { FCCPC_EMAIL, NDPC_GENERAL_HINT, SUPPORT_LINE } from "@/lib/contacts";
import { fmtDate } from "@/lib/format";
import { OWE_LINE } from "@/lib/status";
import { NoCase } from "@/components/NoCase";
import { Icon, type IconName } from "@/components/ds/Icon";
import { PageHeader, Panel, Button, Status, Field, Switch, Banner, Eyebrow, buttonClass, type Tone } from "@/components/ds/primitives";
import type { DraftKind } from "@/lib/drafts";

const META: Record<DraftKind, { n: string; title: string; to: string; icon: IconName }> = {
  lender: { n: "1", title: "Complaint to the lender", to: "Send first", icon: "mail" },
  fccpc: { n: "2", title: "Escalation to the FCCPC", to: FCCPC_EMAIL, icon: "scale" },
  ndpc: { n: "3", title: "Complaint to the NDPC", to: "About your contacts' data", icon: "lock" },
  contacts: { n: "4", title: "Message to your contacts", to: "English and Pidgin", icon: "users" },
};
function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
const mailto = (to: string, subject: string, body: string) => `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

function LetterShell({ kind, status, onWrite, busy, has, children }: { kind: DraftKind; status: ReactNode; onWrite: () => void; busy: boolean; has: boolean; children: ReactNode }) {
  const m = META[kind];
  return (
    <Panel className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4 sm:px-6">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-line bg-surface-2 text-fg-2"><Icon name={m.icon} size={16} /></span>
        <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="font-mono text-[11.5px] text-fg-3">{m.n}</span><h2 className="t-title text-fg">{m.title}</h2></div><div className="truncate font-mono text-[11.5px] text-fg-3">{m.to}</div></div>
        {status}
        <Button onClick={onWrite} disabled={busy} icon={has ? "clock" : "sparkle"}>{has ? "Write it again" : kind === "contacts" ? "Write this message" : "Write this letter"}</Button>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </Panel>
  );
}

export default function DocumentsPage() {
  const { app, view: v } = useView();
  const [busy, setBusy] = useState<DraftKind | "all" | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  if (!app.result || !v) return <NoCase />;

  const matched = [...new Set([...v.incidents.flatMap((i) => i.hits.map((h) => h.rule.id)), ...v.caseHits.map((h) => h.rule.id)])];
  const ctx = () => ({ view: v, form: { app: app.form.app, company: app.form.company, state: app.form.state, complainedOn: app.form.complainedOn, loanDate: app.form.loanDate }, rules: listRules(), today: new Date() });
  const make = async (kind: DraftKind) => {
    const out = await generateDraft(kind, ctx(), matched, fetchPost, addLog);
    setDraftsState({ drafts: { ...getState().drafts, [kind]: { ...out.draft, source: out.source } } });
  };
  const run = async (kinds: DraftKind[]) => { setBusy(kinds.length > 1 ? "all" : kinds[0]); try { await Promise.all(kinds.map(make)); } finally { setBusy(null); } };
  const edit = (kind: DraftKind, p: Record<string, string>) => setDraftsState({ drafts: { ...app.drafts, [kind]: { ...app.drafts[kind]!, ...p } } });
  const copy = async (id: string, text: string) => { await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(null), 1500); };

  const unlock = v.complaint?.earliestEscalation.conservative ?? null;
  const unlocked = !!unlock && unlock.getTime() <= Date.now();
  const writing = (k: DraftKind) => busy === k || busy === "all";
  const draftStatus = (k: DraftKind): ReactNode => {
    if (writing(k)) return <Status tone="neutral" icon="clock">Writing…</Status>;
    if (k === "fccpc" && !unlocked) return <Status tone="warn" icon="lock">{unlock ? `Locked until ${fmtDate(unlock)}` : "Locked"}</Status>;
    const d = app.drafts[k];
    if (!d) return <Status tone="neutral" icon="circle-dashed">Not written</Status>;
    return d.source === "template" ? <Status tone="warn">Template · check it</Status> : <Status tone="ok">Ready</Status>;
  };

  const letter = (kind: Exclude<DraftKind, "contacts">) => {
    const d = app.drafts[kind];
    const to = kind === "lender" ? app.lenderEmail : kind === "fccpc" ? FCCPC_EMAIL : app.ndpcEmail;
    const locked = kind === "fccpc" && !unlocked;
    const full = d ? `Subject: ${d.subject}\n\n${d.body}` : "";
    return (
      <LetterShell key={kind} kind={kind} status={draftStatus(kind)} onWrite={() => run([kind])} busy={busy !== null} has={!!d}>
        {kind === "lender" && (
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr]">
            <p className="text-[13.5px] text-fg-2">The rules ask you to complain to the lender before the FCCPC. This letter asks them to stop contacting your contacts, delete that data, and send a statement of account. It does not say you owe nothing.</p>
            <Field label="Lender's complaints email" hint="If you have one. Leave blank to copy instead."><input className="field" inputMode="email" value={app.lenderEmail} onChange={(e) => setDraftsState({ lenderEmail: e.target.value })} placeholder="complaints@…" /></Field>
          </div>
        )}
        {kind === "fccpc" && (
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr]">
            <Field label="Date you first complained to the lender"><input type="date" className="field" value={app.form.complainedOn} onChange={(e) => setForm({ complained: e.target.value ? "yes" : "", complainedOn: e.target.value })} /></Field>
            {unlock
              ? <Banner tone={unlocked ? "ok" : "warn"} icon={unlocked ? "unlock" : "lock"} title={unlocked ? `You can send this now (from ${fmtDate(unlock)})` : `Earliest date to send: ${fmtDate(unlock)}`}>Reg. 22(d) gives the lender 24 hours, at most 48. Guidelines paras 43 to 45 add notice and 14 days. Aabo uses the later date to be safe.</Banner>
              : <Banner tone="neutral" icon="calendar">Enter the date you first complained to see when you can send this.</Banner>}
            {v.complaint && <div className="sm:col-span-2"><Button icon="calendar" onClick={() => import("@/lib/ics").then((m) => m.downloadCalendar(v.complaint!.complaintAt, { lender: app.form.app || undefined }))}>Add reminders to my calendar (.ics)</Button><span className="ml-3 text-[12.5px] text-fg-3">Three dates: 24 hours, 48 hours, and the day you can write to the FCCPC.</span></div>}
          </div>
        )}
        {kind === "ndpc" && (
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr]">
            <p className="text-[13.5px] text-fg-2">People in your contacts never agreed to be messaged about your loan. This complaint asks the Data Protection Commission to look at how their data was used.</p>
            <Field label="NDPC email to send to" hint={NDPC_GENERAL_HINT}><input className="field" inputMode="email" value={app.ndpcEmail} onChange={(e) => setDraftsState({ ndpcEmail: e.target.value })} placeholder="Check ndpc.gov.ng" /></Field>
          </div>
        )}
        {d && (
          <div className="mt-5 space-y-3 border-t border-line pt-5">
            <Field label="Subject"><input className="field" value={d.subject ?? ""} onChange={(e) => edit(kind, { subject: e.target.value })} /></Field>
            <Field label="Letter" hint="Fill in the [square brackets] and check every fact before you send. Attach your evidence pack."><textarea className="field min-h-80 font-mono !text-[13px]" value={d.body ?? ""} onChange={(e) => edit(kind, { body: e.target.value })} /></Field>
            {locked && <p className="flex items-center gap-2 text-[13px] text-warn-ink"><Icon name="lock" size={14} />Sending is off until {unlock ? fmtDate(unlock) : "you enter the date of your first complaint"}. You can read and edit the draft now.</p>}
            <div className="flex flex-wrap gap-2">
              <Button icon="copy" disabled={locked} onClick={() => copy(kind, full)}>{copied === kind ? "Copied" : "Copy"}</Button>
              <Button icon="download" disabled={locked} onClick={() => download(`aabo-${kind}-letter.txt`, full)}>Download .txt</Button>
              {to.includes("@") && <a className={buttonClass("primary", "md")} aria-disabled={locked || undefined} href={locked ? undefined : mailto(to.trim(), d.subject ?? "", d.body ?? "")}><Icon name="mail" size={15} />Open in email</a>}
            </div>
          </div>
        )}
      </LetterShell>
    );
  };

  const cd = app.drafts.contacts;
  const tone: Tone = app.maskContacts ? "ok" : "warn";
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Act · Documents" title="Your evidence and complaints"
        lead={<>Every number, date and citation in these letters is filled in by code from your case and the verified rules. Edit anything. {OWE_LINE}</>}
        actions={<Button variant="primary" size="lg" icon="sparkle" loading={busy === "all"} disabled={busy !== null} onClick={() => run(["lender", "fccpc", "ndpc", "contacts"])}>{busy === "all" ? "Writing all four…" : "Write all four drafts"}</Button>} />

      <Panel className="grid overflow-hidden p-0 md:grid-cols-[1fr_auto]">
        <div className="flex gap-4 p-5 sm:p-6">
          <span className="grid h-12 w-10 shrink-0 place-items-center rounded-[5px] border border-line-strong/60 bg-surface-2 text-fg-2"><Icon name="file" size={18} /></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h2 className="t-title text-fg">Evidence pack</h2><span className="font-mono text-[11.5px] text-fg-3">PDF · prints in black and white</span></div>
            <p className="mt-1 text-[13.5px] text-fg-2">Cover summary, timeline with screenshots, rule cards with quotes, the cost working, the register result, and an appendix of originals with SHA-256 hashes. The cover carries a fingerprint anyone can check at <a href="/verify" target="_blank" className="underline decoration-line-strong underline-offset-2 hover:text-fg">/verify</a>.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3"><Switch checked={!app.maskContacts} onChange={(on) => setMask(!on)} label="Show contacts' numbers in full (official copy)" /><Status tone={tone} icon={app.maskContacts ? "eye-off" : "eye"} size="sm">{app.maskContacts ? "Numbers masked" : "Numbers shown"}</Status></div>
          </div>
        </div>
        <div className="flex items-center border-t border-line bg-surface-2/40 p-5 sm:p-6 md:border-l md:border-t-0">
          <Button variant="primary" size="lg" icon="download" className="w-full" loading={pdfBusy} onClick={async () => { setPdfBusy(true); try { const m = await import("@/lib/pdf/download"); await m.downloadEvidencePack(app, v); } finally { setPdfBusy(false); } }}>{pdfBusy ? "Building the PDF…" : "Download evidence pack"}</Button>
        </div>
      </Panel>

      {letter("lender")}{letter("fccpc")}{letter("ndpc")}

      <LetterShell kind="contacts" status={draftStatus("contacts")} onWrite={() => run(["contacts"])} busy={busy !== null} has={!!cd}>
        <p className="text-[13.5px] text-fg-2">Short and calm, for family, friends and colleagues who may have received messages about you. It asks them to screenshot what they got and not to reply.</p>
        {cd && (
          <div className="mt-5 grid gap-4 border-t border-line pt-5 lg:grid-cols-2">
            {(["english", "pidgin"] as const).map((k) => (
              <div key={k}>
                <Field label={k === "english" ? "English" : "Pidgin"}><textarea className="field min-h-36" value={cd[k] ?? ""} onChange={(e) => edit("contacts", { [k]: e.target.value })} /></Field>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button icon="copy" onClick={() => copy("c" + k, cd[k] ?? "")}>{copied === "c" + k ? "Copied" : "Copy"}</Button>
                  <a className={buttonClass("secondary", "md")} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(cd[k] ?? "")}`}><Icon name="send" size={15} />Share on WhatsApp</a>
                </div>
              </div>
            ))}
          </div>
        )}
      </LetterShell>

      <Panel className="p-5 sm:p-6">
        <Eyebrow>A note for you</Eyebrow>
        <p className="t-title mt-2 text-fg">This is not your fault.</p>
        <p className="mt-2 max-w-2xl text-[14px] text-fg-2">Being shamed in front of the people you know is a harm in itself, and it is allowed to hurt. You do not have to deal with it alone.</p>
        {SUPPORT_LINE && <p className="mt-2 text-[14px] text-fg">{SUPPORT_LINE.name}: <span className="font-mono">{SUPPORT_LINE.number}</span></p>}
        <p className="mt-3 text-[13.5px] text-fg-2">If you feel unsafe or are thinking of harming yourself, tell someone you trust today, or go to the nearest hospital.</p>
      </Panel>
    </div>
  );
}
