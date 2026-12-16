"use client";
import { useState } from "react";
import { useView } from "@/lib/useView";
import { setOverride, setMask } from "@/lib/store";
import { fmtWhen, maskContact } from "@/lib/format";
import { CategoryChip, RuleChip, RuleDrawer, card } from "@/components/ui";
import { NoCase } from "@/components/NoCase";
import { DISCLAIMER } from "@/lib/status";
import type { RuleHit } from "@/lib/view";

const KIND = { message: "Message", call_group: "Calls", permission_screen: "App permissions" } as const;
const field = "rounded-lg border border-fg/25 bg-transparent px-2.5 py-1.5 text-sm";

export default function TimelinePage() {
  const { app, view: v } = useView();
  const [rule, setRule] = useState<RuleHit | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  if (!app.result || !v) return <NoCase />;
  const shot = new Map(app.shots.map((s) => [s.id, s]));
  const mask = app.maskContacts;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl">Timeline</h1>
          <p className="text-sm opacity-80">{v.incidents.length} incidents in date order. Open a rule to read the exact words and the official source.</p>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!mask} onChange={(e) => setMask(!e.target.checked)} />Show contacts&apos; phone numbers</label>
      </header>

      {v.counts.undatedEvents > 0 && <p className="rounded-lg border border-warn bg-warn/10 p-3 text-sm">{v.counts.undatedEvents} item{v.counts.undatedEvents === 1 ? " has" : "s have"} no clear date, so {v.counts.undatedEvents === 1 ? "it is" : "they are"} left out of the per-day counts. Set a date below if you know it.</p>}

      <ol className="space-y-3">
        {v.incidents.map((inc) => {
          const cl = inc.classification;
          const ev = v.events.find((e) => e.id === inc.id);
          const needsName = inc.type === "message" && inc.to_contact && !inc.recipient;
          return (
            <li key={inc.id} className={`${card} !p-4`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <time className="font-medium tabular-nums">{fmtWhen(inc.at)}</time>
                <span className="opacity-60">{KIND[inc.type]}</span>
                {inc.type === "message" && inc.to_contact && <span className="opacity-60">sent to {inc.recipient ? maskContact(inc.recipient, mask) : "someone in the borrower's contacts"}</span>}
                {inc.type === "message" && inc.to_contact === false && <span className="opacity-60">sent to the borrower</span>}
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {cl ? cl.categories.map((c) => <CategoryChip key={c} category={c} severity={cl.severity} />) : <span className="rounded-full border border-warn px-2.5 py-0.5 text-xs text-warn">Not sorted</span>}
                {inc.hits.map((h) => <RuleChip key={h.rule.id} hit={h} onOpen={setRule} />)}
              </div>

              <p className="mt-2 text-sm">{cl?.summary ?? inc.text.slice(0, 160)}</p>

              <details className="mt-2 text-sm">
                <summary className="cursor-pointer opacity-70">{inc.type === "message" ? "Show the message" : "Show the details"}</summary>
                <p className="mt-1 whitespace-pre-wrap rounded-lg bg-fg/5 p-3">{inc.text}</p>
                {inc.sender && <p className="mt-1 text-xs opacity-70">From: {maskContact(inc.sender, false)}</p>}
              </details>

              {(needsName || (inc.type === "message" && !inc.at)) && ev && (
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  {needsName && <label className="flex items-center gap-2">Who got this message?<input className={field} placeholder="Name" onBlur={(e) => e.target.value.trim() && setOverride(inc.id, { recipient: e.target.value.trim() })} /></label>}
                  {!inc.at && <label className="flex items-center gap-2">Date and time<input type="datetime-local" className={field} onChange={(e) => e.target.value && setOverride(inc.id, { at: e.target.value })} /></label>}
                </div>
              )}

              {inc.sourceIds.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {inc.sourceIds.slice(0, 6).map((id) => shot.get(id) && (
                    <button key={id} onClick={() => setZoom(id)} aria-label={`Open screenshot ${shot.get(id)!.name}`} className="h-16 w-12 overflow-hidden rounded border border-fg/20">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={shot.get(id)!.dataUrl} alt="" className="h-full w-full object-cover object-top" />
                    </button>
                  ))}
                  {inc.sourceIds.length > 6 && <span className="self-center text-xs opacity-60">+{inc.sourceIds.length - 6} more</span>}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <p className="text-xs opacity-70">{DISCLAIMER}</p>
      <RuleDrawer hit={rule} onClose={() => setRule(null)} />
      {zoom && shot.get(zoom) && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setZoom(null)} role="dialog" aria-label="Screenshot">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot.get(zoom)!.dataUrl} alt={shot.get(zoom)!.name} className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
    </div>
  );
}
