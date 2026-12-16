"use client";
import { useState } from "react";
import { useView } from "@/lib/useView";
import { setDraftsState, addLog, fetchPost, setMask, setForm } from "@/lib/store";
import { generateDraft } from "@/lib/draft-client";
import { listRules } from "@/lib/rules";
import { FCCPC_EMAIL, NDPC_GENERAL_HINT, SUPPORT_LINE } from "@/lib/contacts";
import { fmtDate } from "@/lib/format";
import { DISCLAIMER, OWE_LINE } from "@/lib/status";
import { btnGhost, btnPrimary, card } from "@/components/ui";
import { NoCase } from "@/components/NoCase";
import type { DraftKind } from "@/lib/drafts";

const field = "mt-1 w-full rounded-lg border border-fg/25 bg-transparent px-3 py-2 text-sm";
const TITLES: Record<DraftKind, string> = { lender: "1. Complaint to the lender", fccpc: "2. Escalation to the FCCPC", ndpc: "3. Complaint to the NDPC about your contacts' data", contacts: "4. Message to your contacts" };

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
const mailto = (to: string, subject: string, body: string) => `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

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
    setDraftsState({ drafts: { ...(await import("@/lib/store")).getState().drafts, [kind]: { ...out.draft, source: out.source } } });
  };
  const run = async (kinds: DraftKind[]) => { setBusy(kinds.length > 1 ? "all" : kinds[0]); try { await Promise.all(kinds.map(make)); } finally { setBusy(null); } };
  const edit = (kind: DraftKind, p: Record<string, string>) => setDraftsState({ drafts: { ...app.drafts, [kind]: { ...app.drafts[kind]!, ...p } } });
  const copy = async (id: string, text: string) => { await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(null), 1500); };

  const unlock = v.complaint?.earliestEscalation.conservative ?? null;
  const unlocked = !!unlock && unlock.getTime() <= Date.now();

  const letter = (kind: Exclude<DraftKind, "contacts">) => {
    const d = app.drafts[kind];
    const to = kind === "lender" ? app.lenderEmail : kind === "fccpc" ? FCCPC_EMAIL : app.ndpcEmail;
    const locked = kind === "fccpc" && !unlocked;
    const full = d ? `Subject: ${d.subject}\n\n${d.body}` : "";
    return (
      <section key={kind} className={card}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-serif text-xl">{TITLES[kind]}</h2>
          <button className={`${btnGhost} ml-auto`} disabled={busy !== null} onClick={() => run([kind])}>{d ? "Write it again" : "Write this letter"}</button>
        </div>
        {kind === "lender" && <p className="mt-2 text-sm opacity-80">Send this first. The rules ask you to complain to the lender before the FCCPC. It does not say you owe nothing.</p>}
        {kind === "lender" && <label className="mt-3 block text-sm">Lender's complaints email, if you have one<input className={field} inputMode="email" value={app.lenderEmail} onChange={(e) => setDraftsState({ lenderEmail: e.target.value })} placeholder="complaints@…" /></label>}
        {kind === "fccpc" && (
          <div className="mt-2 space-y-2 text-sm">
            <p className="opacity-80">Use this after the lender's time to reply has passed. Sent to {FCCPC_EMAIL}.</p>
            <label className="block">Date you first complained to the lender
              <input type="date" className={field} value={app.form.complainedOn} onChange={(e) => setForm({ complained: e.target.value ? "yes" : "", complainedOn: e.target.value })} />
            </label>
            {unlock
              ? <p className={`rounded-lg border p-3 ${unlocked ? "border-accent/50 bg-accent/10" : "border-warn/60 bg-warn/10"}`}>
                  {unlocked ? `You can send this now. The earliest date was ${fmtDate(unlock)}.` : `Earliest date to send: ${fmtDate(unlock)}.`}
                  <span className="mt-1 block text-xs opacity-80">Why: the Regulations (Reg. 22(d)) give the lender 24 hours, or at most 48 hours, to resolve a complaint. The Guidelines (paras 43 to 45) add written notice and 14 days if it is still unresolved. Aabo uses the later date to be safe.</span>
                </p>
              : <p className="rounded-lg border border-fg/20 p-3">Enter the date you first complained to the lender to see the earliest date you can send this.</p>}
          </div>
        )}
        {kind === "ndpc" && (
          <div className="mt-2 space-y-2 text-sm">
            <label className="block">NDPC email to send to<input className={field} inputMode="email" value={app.ndpcEmail} onChange={(e) => setDraftsState({ ndpcEmail: e.target.value })} placeholder="Check ndpc.gov.ng" /></label>
            <p className="text-xs opacity-70">{NDPC_GENERAL_HINT}</p>
          </div>
        )}
        {d && (
          <div className="mt-4 space-y-3">
            {d.source === "template" && <p className="text-xs text-warn">The writing helper was not available, so this is a plain template. Check it carefully.</p>}
            <label className="block text-sm">Subject<input className={field} value={d.subject ?? ""} onChange={(e) => edit(kind, { subject: e.target.value })} /></label>
            <label className="block text-sm">Letter<textarea className={`${field} min-h-72 font-mono leading-relaxed`} value={d.body ?? ""} onChange={(e) => edit(kind, { body: e.target.value })} /></label>
            <p className="text-xs opacity-70">Fill in the [square brackets] and check every fact before you send. Attach your evidence pack.</p>
            {locked && <p className="text-sm text-warn">Sending is switched off until {unlock ? fmtDate(unlock) : "you enter the date of your first complaint"}. You can read and edit the draft now.</p>}
            <div className="flex flex-wrap gap-2">
              <button className={btnGhost} disabled={locked} onClick={() => copy(kind, full)}>{copied === kind ? "Copied" : "Copy"}</button>
              <button className={btnGhost} disabled={locked} onClick={() => download(`aabo-${kind}-letter.txt`, full)}>Download .txt</button>
              {to.includes("@") && <a className={`${btnPrimary} ${locked ? "pointer-events-none opacity-40" : ""}`} aria-disabled={locked} href={locked ? undefined : mailto(to.trim(), d.subject ?? "", d.body ?? "")}>Open in email</a>}
            </div>
          </div>
        )}
      </section>
    );
  };

  const cd = app.drafts.contacts;
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif text-3xl sm:text-4xl">Documents</h1>
        <p className="mt-1 text-sm opacity-80">{OWE_LINE} Every number, date and citation in these letters is filled in by code from your case and the verified rules. Edit anything.</p>
      </header>

      <section className={card}>
        <h2 className="font-serif text-xl">Evidence pack (PDF)</h2>
        <p className="mt-1 text-sm opacity-80">Cover summary, timeline with screenshots, rule cards, the cost working, the register result and an appendix of your original screenshots with file hashes.</p>
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={!app.maskContacts} onChange={(e) => setMask(!e.target.checked)} /> Show contacts' phone numbers in full (for the official copy). Off by default.</label>
        <button className={`${btnPrimary} mt-3`} disabled={pdfBusy} onClick={async () => { setPdfBusy(true); try { const m = await import("@/lib/pdf/download"); await m.downloadEvidencePack(app, v); } finally { setPdfBusy(false); } }}>{pdfBusy ? "Building the PDF…" : "Download evidence pack"}</button>
      </section>

      <div className="flex flex-wrap gap-2"><button className={btnPrimary} disabled={busy !== null} onClick={() => run(["lender", "fccpc", "ndpc", "contacts"])}>{busy === "all" ? "Writing all four…" : "Write all four drafts"}</button></div>
      {letter("lender")}{letter("fccpc")}{letter("ndpc")}

      <section className={card}>
        <div className="flex flex-wrap items-center gap-3"><h2 className="font-serif text-xl">{TITLES.contacts}</h2><button className={`${btnGhost} ml-auto`} disabled={busy !== null} onClick={() => run(["contacts"])}>{cd ? "Write it again" : "Write this message"}</button></div>
        <p className="mt-2 text-sm opacity-80">Short and calm, for family, friends and colleagues who may have received messages about you.</p>
        {cd && (["english", "pidgin"] as const).map((k) => (
          <div key={k} className="mt-3">
            <label className="block text-sm">{k === "english" ? "English" : "Pidgin"}<textarea className={`${field} min-h-28`} value={cd[k] ?? ""} onChange={(e) => edit("contacts", { [k]: e.target.value })} /></label>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className={btnGhost} onClick={() => copy("c" + k, cd[k] ?? "")}>{copied === "c" + k ? "Copied" : "Copy"}</button>
              <a className={btnGhost} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(cd[k] ?? "")}`}>Share on WhatsApp</a>
            </div>
          </div>
        ))}
      </section>

      <section className={`${card} text-sm`}>
        <h2 className="font-serif text-xl">A note for you</h2>
        <p className="mt-2">This is not your fault. Being shamed in front of the people you know is a harm in itself, and it is allowed to hurt. You do not have to deal with it alone.</p>
        {SUPPORT_LINE && <p className="mt-2">{SUPPORT_LINE.name}: {SUPPORT_LINE.number}</p>}
        <p className="mt-2 opacity-80">If you feel unsafe or are thinking of harming yourself, tell someone you trust today, or go to the nearest hospital.</p>
      </section>
      <p className="text-xs opacity-70">{DISCLAIMER}</p>
    </div>
  );
}
