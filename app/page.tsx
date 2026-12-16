"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp, addFiles, removeShot, setForm, start, loadSample } from "@/lib/store";
import { DISCLAIMER, OWE_LINE } from "@/lib/status";
import { btnGhost, btnPrimary, card } from "@/components/ui";

const input = "mt-1 w-full rounded-lg border border-fg/25 bg-transparent px-3 py-2 text-sm";

export default function Start() {
  const app = useApp();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = app.shots.filter((s) => s.status === "ready" || s.status === "ok" || s.status === "low" || s.status === "waiting" || s.status === "failed").length;
  const preparing = app.shots.some((s) => s.status === "preparing");
  const unsupported = app.shots.filter((s) => s.status === "unsupported");
  const f = app.form;

  const go = () => { start(); router.push("/run"); };
  const sample = async () => { setBusy(true); await loadSample(); setBusy(false); go(); };

  return (
    <div className="space-y-8">
      <section>
        <h1 className="font-serif text-4xl leading-tight sm:text-6xl">Owe money, not your dignity.</h1>
        <ul className="mt-4 max-w-2xl space-y-1 text-base sm:text-lg">
          <li>Drop in the screenshots of what a loan app sent you or your contacts.</li>
          <li>In seconds Aabo builds a dated timeline, checks the lender against the official register and works out what the loan really cost.</li>
          <li>You get the rules that may apply, with exact citations, and complaints ready to send.</li>
        </ul>
      </section>

      <section
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); addFiles([...e.dataTransfer.files]); }}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition sm:p-10 ${over ? "border-accent bg-accent/10" : "border-fg/25"}`}
      >
        <p className="text-lg font-medium">Drag screenshots here</p>
        <p className="mt-1 text-sm opacity-70">Messages your contacts got, threats, call logs, the loan offer, the app&apos;s permission screen. PNG, JPEG or WebP.</p>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button className={btnGhost} onClick={() => fileRef.current?.click()}>Choose screenshots</button>
          <button className={btnGhost} onClick={sample} disabled={busy}>{busy ? "Loading sample…" : "Try with a sample case"}</button>
        </div>
        {app.shots.length > 0 && (
          <>
            <p className="mt-5 text-sm">{ready} screenshot{ready === 1 ? "" : "s"} added{preparing ? " (preparing…)" : ""}</p>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8 lg:grid-cols-10">
              {app.shots.map((s) => (
                <div key={s.id} className="relative aspect-[3/4] overflow-hidden rounded-md border border-fg/15 bg-fg/5">
                  {s.dataUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.dataUrl} alt={s.name} className="h-full w-full object-cover object-top" /> : <div className="grid h-full place-items-center text-[10px] opacity-60">…</div>}
                  <button aria-label={`Remove ${s.name}`} onClick={() => removeShot(s.id)} className="absolute right-0.5 top-0.5 rounded bg-black/60 px-1 text-xs text-white">✕</button>
                </div>
              ))}
            </div>
          </>
        )}
        {unsupported.length > 0 && <p role="alert" className="mt-3 text-sm text-warn">{unsupported.length} file{unsupported.length === 1 ? "" : "s"} couldn&apos;t be opened: {unsupported[0].error}</p>}
      </section>

      <section className={card}>
        <h2 className="font-medium">A few details <span className="font-normal opacity-60">(all optional, but they make the check better)</span></h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">App name<input className={input} value={f.app} onChange={(e) => setForm({ app: e.target.value })} placeholder="e.g. the name on the app icon" /></label>
          <label className="text-sm">Lender company, if you know it<input className={input} value={f.company} onChange={(e) => setForm({ company: e.target.value })} /></label>
          <label className="text-sm">Date you received the money<input type="date" className={input} value={f.loanDate} onChange={(e) => setForm({ loanDate: e.target.value })} /></label>
          <label className="text-sm">State where you live<input className={input} value={f.state} onChange={(e) => setForm({ state: e.target.value })} /></label>
          <fieldset className="text-sm sm:col-span-2">
            <legend>Have you already complained to the lender?</legend>
            <div className="mt-1 flex flex-wrap items-center gap-4">
              {(["yes", "no"] as const).map((v) => <label key={v} className="flex items-center gap-2"><input type="radio" name="complained" checked={f.complained === v} onChange={() => setForm({ complained: v })} />{v === "yes" ? "Yes" : "Not yet"}</label>)}
              {f.complained === "yes" && <label className="flex items-center gap-2">On<input type="date" className="rounded-lg border border-fg/25 bg-transparent px-3 py-1.5" value={f.complainedOn} onChange={(e) => setForm({ complainedOn: e.target.value })} /></label>}
            </div>
          </fieldset>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <button className={btnPrimary} disabled={ready === 0 || preparing} onClick={go}>Read my screenshots →</button>
        {ready === 0 && <span className="text-sm opacity-70">Add at least one screenshot to start.</span>}
      </div>

      <section className="space-y-2 text-sm opacity-80">
        <p><span className="font-medium">Your privacy.</span> Screenshots are opened in your browser and sent one at a time to our server, which passes them to Fireworks (and the AI models it routes to) to be read. Aabo stores nothing: no database, no files. Close the tab or press “Delete everything” and it&apos;s gone. Phone numbers of your contacts are masked on screen by default.</p>
        <p>{DISCLAIMER} {OWE_LINE}</p>
      </section>
    </div>
  );
}
