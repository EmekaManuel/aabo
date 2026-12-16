"use client";
import { useState } from "react";
import { useView } from "@/lib/useView";
import { addLog, fetchPost } from "@/lib/store";
import { askQuestion, type AskResult } from "@/lib/ask";
import { listRules, getRule } from "@/lib/rules";
import { btnPrimary, card, RuleDrawer } from "@/components/ui";
import { NoCase } from "@/components/NoCase";
import { DISCLAIMER } from "@/lib/status";
import type { RuleHit } from "@/lib/view";

const SUGGESTED = ["Can they call my boss?", "What happens if I complain?", "Can they message my contacts?", "Is the interest rate allowed?"];

export default function AskPage() {
  const { app, view: v } = useView();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [turns, setTurns] = useState<{ q: string; a: AskResult }[]>([]);
  const [open, setOpen] = useState<RuleHit | null>(null);
  if (!app.result || !v) return <NoCase />;

  const ask = async (text: string) => {
    if (!text.trim() || busy) return;
    setBusy(true); setQ("");
    try {
      const a = await askQuestion(text.trim(), { view: v, form: { app: app.form.app, company: app.form.company, loanDate: app.form.loanDate, complainedOn: app.form.complainedOn }, rules: listRules() }, fetchPost, addLog);
      setTurns((t) => [{ q: text.trim(), a }, ...t]);
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <header><h1 className="font-serif text-3xl sm:text-4xl">Ask Aabo</h1><p className="mt-1 text-sm opacity-80">Questions about your case and the rules Aabo holds. Answers cite a rule or say there is none. Not legal advice.</p></header>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <input className="w-full rounded-lg border border-fg/25 bg-transparent px-3 py-2.5 text-sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Can they call my boss?" maxLength={300} aria-label="Your question" />
        <button className={btnPrimary} disabled={busy || !q.trim()}>{busy ? "Thinking…" : "Ask"}</button>
      </form>
      <div className="flex flex-wrap gap-2">{SUGGESTED.map((s) => <button key={s} disabled={busy} onClick={() => ask(s)} className="rounded-full border border-fg/25 px-3 py-1 text-sm hover:bg-fg/5 disabled:opacity-40">{s}</button>)}</div>
      {turns.map((t, i) => (
        <section key={i} className={card}>
          <p className="text-sm opacity-70">{t.q}</p>
          <p className="mt-2">{t.a.answer}</p>
          {(t.a.rules.length > 0 || t.a.facts.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {t.a.rules.map((id) => { const r = getRule(id); return r ? <button key={id} onClick={() => setOpen({ rule: r, reason: r.applies_when })} className="rounded-full border border-accent/60 bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent hover:bg-accent/20" title={r.title}>{r.section}</button> : null; })}
              {t.a.facts.map((f) => <span key={f} className="rounded-full border border-fg/25 px-2.5 py-0.5 text-xs opacity-80">{f}</span>)}
            </div>
          )}
        </section>
      ))}
      <RuleDrawer hit={open} onClose={() => setOpen(null)} />
      <p className="text-xs opacity-70">{DISCLAIMER}</p>
    </div>
  );
}
