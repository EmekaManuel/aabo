"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useApp, start, retry } from "@/lib/store";
import { buildTimeline, computeCounts } from "@/lib/timeline";
import { btnPrimary, btnGhost, card } from "@/components/ui";

const TONE = { waiting: "border-fg/20 opacity-50", ok: "border-accent ring-2 ring-accent/60", low: "border-warn ring-2 ring-warn/60", failed: "border-warn ring-2 ring-warn/60", ready: "border-fg/20", preparing: "border-fg/20", unsupported: "border-severe" } as const;

export default function Run() {
  const app = useApp();
  const [now, setNow] = useState(() => Date.now());
  const running = app.phase === "reading" || app.phase === "analysing";
  useEffect(() => { if (!running) return; const t = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(t); }, [running]);

  const counts = useMemo(() => computeCounts(buildTimeline(app.liveReadings).events), [app.liveReadings]);
  const total = app.shots.filter((s) => s.status !== "unsupported").length;
  const read = app.shots.filter((s) => s.status === "ok" || s.status === "low").length;
  const failed = app.shots.filter((s) => s.status === "failed");
  const elapsed = app.startedAt ? (now - app.startedAt) / 1000 : 0;

  if (app.shots.length === 0) return (
    <div className={card}><h1 className="font-serif text-2xl">Nothing to read yet</h1><p className="mt-2 text-sm opacity-70">Add some screenshots first.</p><Link href="/" className={`${btnPrimary} mt-4`}>Add screenshots</Link></div>
  );

  return (
    <div className="space-y-6">
      <section className={card}>
        <div className="text-xs uppercase tracking-wide opacity-60">{app.readMs != null ? "Reading finished" : app.phase === "idle" ? "Ready" : "Reading"}</div>
        {app.phase === "idle" ? (
          <button className={`${btnPrimary} mt-3`} onClick={() => start()}>Read my screenshots →</button>
        ) : (
          <>
            <div className="mt-1 font-serif text-4xl leading-tight sm:text-6xl" aria-live="polite">
              {app.readMs != null ? `${read} screenshot${read === 1 ? "" : "s"} read in ${(app.readMs / 1000).toFixed(1)}s` : `${elapsed.toFixed(1)}s`}
            </div>
            <div className="mt-1 text-sm opacity-70">
              {app.phase === "done" ? `Everything finished in ${((app.totalMs ?? 0) / 1000).toFixed(1)}s.` : app.phase === "error" ? "Something went wrong." : `${app.stage}…`}
            </div>
          </>
        )}
      </section>

      <section className="grid grid-cols-3 gap-3 text-center">
        {([["Messages", counts.messages], ["Calls", counts.calls], ["Contacts reached", counts.distinctContactsReached]] as const).map(([l, n]) => (
          <div key={l} className={card}><div className="font-serif text-4xl sm:text-5xl">{n}</div><div className="text-xs uppercase tracking-wide opacity-60">{l}</div></div>
        ))}
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm"><span>{read} of {total} read</span><span className="flex gap-3 text-xs opacity-70"><span className="text-accent">● read</span><span className="text-warn">● unsure or unread</span><span>● waiting</span></span></div>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-10 lg:grid-cols-12">
          {app.shots.filter((s) => s.status !== "unsupported").map((s) => (
            <div key={s.id} title={s.name} className={`aspect-[3/4] overflow-hidden rounded-md border-2 transition ${TONE[s.status]}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.dataUrl} alt="" className="h-full w-full object-cover object-top" />
            </div>
          ))}
        </div>
      </section>

      {failed.length > 0 && app.phase !== "reading" && (
        <section role="alert" className="rounded-xl border border-warn bg-warn/10 p-4 text-sm">
          <p className="font-medium">{failed.length} screenshot{failed.length === 1 ? "" : "s"} couldn&apos;t be read.</p>
          <p className="mt-1 opacity-80">{failed.map((s) => s.name).slice(0, 5).join(", ")}{failed.length > 5 ? "…" : ""}. They are left out of your timeline. Try again, or add a clearer screenshot.</p>
          <button className={`${btnGhost} mt-3`} onClick={retry}>Try again (only the unread ones)</button>
        </section>
      )}
      {app.phase === "error" && (
        <section role="alert" className="rounded-xl border border-severe bg-severe/10 p-4 text-sm"><p className="font-medium">Aabo couldn&apos;t finish.</p><p className="mt-1 opacity-80">{app.error}</p><button className={`${btnGhost} mt-3`} onClick={retry}>Try again</button></section>
      )}
      {app.phase === "done" && <Link href="/case" className={btnPrimary}>See your case →</Link>}
    </div>
  );
}
