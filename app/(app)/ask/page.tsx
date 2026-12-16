"use client";
import { useEffect, useRef, useState } from "react";
import { useView } from "@/lib/useView";
import { addLog, fetchPost } from "@/lib/store";
import { askQuestion, type AskResult } from "@/lib/ask";
import { listRules, getRule } from "@/lib/rules";
import { RuleDrawer } from "@/components/ui";
import { NoCase } from "@/components/NoCase";
import { Icon } from "@/components/ds/Icon";
import { PageHeader, Button, Status, Eyebrow, Kbd, LogoMark, Spinner } from "@/components/ds/primitives";
import type { RuleHit } from "@/lib/view";
import { ASK_LANGS, type AskLang } from "@/lib/prompts/ask";

const SUGGESTED_EN = ["Can they call my boss?", "What happens if I complain?", "Can they message my contacts?", "Is the interest rate allowed?"];
const SUGGESTED_PCM = ["Dem fit call my oga for work?", "Wetin go happen if I complain?", "Dem fit message my people?", "This interest no too much?"];

export default function AskPage() {
  const { app, view: v } = useView();
  const [q, setQ] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [turns, setTurns] = useState<{ q: string; a: AskResult }[]>([]);
  const [open, setOpen] = useState<RuleHit | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [lang, setLang] = useState<AskLang>("auto");
  const [showEn, setShowEn] = useState<Record<number, boolean>>({});
  const SUGGESTED = lang === "pcm" ? SUGGESTED_PCM : SUGGESTED_EN;

  const ask = async (text: string) => {
    if (!text.trim() || pending || !v) return;
    setPending(text.trim()); setQ("");
    try {
      const a = await askQuestion(text.trim(), { view: v, form: { app: app.form.app, company: app.form.company, loanDate: app.form.loanDate, complainedOn: app.form.complainedOn }, rules: listRules() }, fetchPost, addLog, lang);
      setTurns((t) => [...t, { q: text.trim(), a }]);
    } finally { setPending(null); setTimeout(() => inputRef.current?.focus(), 0); }
  };
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("q");
    if (p && v) { history.replaceState(null, "", "/ask"); ask(p); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!v]);
  if (!app.result || !v) return <NoCase />;

  return (
    <div className="mx-auto max-w-[760px] space-y-6">
      <PageHeader eyebrow="Act · Ask Aabo" title="Ask about your case" lead="Answers use your case and only the rules in Aabo's verified library. Each one cites a rule, or says plainly that there isn't one. Ask in English, Pidgin, Yoruba, Igbo or Hausa. Not legal advice." />

      <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Answer language">
        <Eyebrow className="mr-1">Answer in</Eyebrow>
        {(Object.keys(ASK_LANGS) as AskLang[]).map((k) => (
          <button key={k} role="radio" aria-checked={lang === k} onClick={() => setLang(k)}
            className={`h-7 rounded-full border px-3 text-[12.5px] transition ${lang === k ? "border-fg bg-ink text-ink-fg" : "border-line text-fg-2 hover:text-fg"}`}>{ASK_LANGS[k]}</button>
        ))}
      </div>

      {turns.length === 0 && !pending && (
        <div className="grid gap-2 sm:grid-cols-2">
          {SUGGESTED.map((s) => (
            <button key={s} onClick={() => ask(s)} className="panel group flex items-center justify-between gap-3 px-4 py-3.5 text-left text-[14px] text-fg-2 transition hover:border-line-strong/60 hover:text-fg">
              {s}<Icon name="arrow-right" size={15} className="shrink-0 text-fg-3 transition group-hover:translate-x-0.5 group-hover:text-fg" />
            </button>
          ))}
        </div>
      )}

      <ol className="space-y-5">
        {turns.map((t, i) => (
          <li key={i} className="space-y-3">
            <div className="flex justify-end"><p className="max-w-[85%] rounded-xl rounded-br-sm bg-ink px-4 py-2.5 text-[14px] text-ink-fg">{t.q}</p></div>
            <div className="panel p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-fg"><LogoMark size={18} /><span className="t-label">Aabo</span></span>
                {t.a.noRule ? <Status tone="neutral" icon="book">No rule in the library</Status> : <Status tone="ok" icon="book">{t.a.rules.length} rule{t.a.rules.length === 1 ? "" : "s"} cited</Status>}
              </div>
              <p className="mt-3 text-[15px] leading-relaxed text-fg" lang={/pidgin/i.test(t.a.language) ? "pcm" : /yoruba/i.test(t.a.language) ? "yo" : /igbo/i.test(t.a.language) ? "ig" : /hausa/i.test(t.a.language) ? "ha" : "en"}>{t.a.answer}</p>
              {!t.a.noRule && !/^english$/i.test(t.a.language) && t.a.answerEn !== t.a.answer && (
                <div className="mt-2">
                  <button onClick={() => setShowEn((x) => ({ ...x, [i]: !x[i] }))} className="inline-flex items-center gap-1 font-mono text-[11.5px] text-fg-3 hover:text-fg"><Icon name={showEn[i] ? "chevron-down" : "chevron-right"} size={12} />{t.a.language} · {showEn[i] ? "hide" : "show"} the English the safety checks read</button>
                  {showEn[i] && <p className="mt-2 border-l-2 border-line pl-3 text-[13.5px] leading-relaxed text-fg-2">{t.a.answerEn}</p>}
                </div>
              )}
              {(t.a.rules.length > 0 || t.a.facts.length > 0) && (
                <div className="mt-4 space-y-2.5 border-t border-line pt-4">
                  {t.a.rules.length > 0 && <div className="flex flex-wrap items-center gap-1.5"><Eyebrow className="mr-1">Rules</Eyebrow>{t.a.rules.map((id) => { const r = getRule(id); return r ? <button key={id} onClick={() => setOpen({ rule: r, reason: r.applies_when })} title={r.title} className="inline-flex h-6 max-w-full items-center gap-1 rounded-full border border-ok/35 bg-ok-soft px-2 text-[12px] font-medium text-ok-ink hover:border-ok/70"><Icon name="book" size={12} /><span className="truncate">{r.section}</span></button> : null; })}</div>}
                  {t.a.facts.length > 0 && <div className="flex flex-wrap items-center gap-1.5"><Eyebrow className="mr-1">From your case</Eyebrow>{t.a.facts.map((f) => <span key={f} className="inline-flex h-6 items-center rounded-full border border-line bg-surface-2 px-2 text-[12px] text-fg-2">{f}</span>)}</div>}
                </div>
              )}
            </div>
          </li>
        ))}
        {pending && (
          <li className="space-y-3">
            <div className="flex justify-end"><p className="max-w-[85%] rounded-xl rounded-br-sm bg-ink px-4 py-2.5 text-[14px] text-ink-fg">{pending}</p></div>
            <div className="panel flex items-center gap-3 p-5 text-[13.5px] text-fg-3"><Spinner />Looking at your case and the rule library…</div>
          </li>
        )}
      </ol>

      <form className="focus-ring sticky bottom-4 flex items-center gap-2 rounded-xl border border-line-strong/60 bg-surface p-1.5 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.45)]" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <Icon name="help" size={16} className="ml-2.5 shrink-0 text-fg-3" />
        <input ref={inputRef} className="h-9 min-w-0 flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-fg-3" value={q} onChange={(e) => setQ(e.target.value)} placeholder={lang === "pcm" ? "Dem fit call my oga for work?" : "Can they call my boss?"} maxLength={300} aria-label="Your question" />
        <span className="hidden sm:inline"><Kbd>↵</Kbd></span>
        <Button variant="primary" disabled={!!pending || !q.trim()} type="submit">Ask</Button>
      </form>
      {turns.length > 0 && <div className="flex flex-wrap gap-1.5">{SUGGESTED.filter((s) => !turns.some((t) => t.q === s)).map((s) => <button key={s} disabled={!!pending} onClick={() => ask(s)} className="h-7 rounded-full border border-line px-3 text-[12.5px] text-fg-2 hover:text-fg disabled:opacity-40">{s}</button>)}</div>}
      <RuleDrawer hit={open} onClose={() => setOpen(null)} />
    </div>
  );
}
