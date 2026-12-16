"use client";
import { useMemo, useState } from "react";
import { useView } from "@/lib/useView";
import { setOverride, setMask } from "@/lib/store";
import { fmtWhen, maskContact, CATEGORY_LABEL } from "@/lib/format";
import { CategoryChip, RuleChip, RuleDrawer, SeverityBadge } from "@/components/ui";
import { NoCase } from "@/components/NoCase";
import { Icon, type IconName } from "@/components/ds/Icon";
import { PageHeader, Switch, Banner, Status, Eyebrow } from "@/components/ds/primitives";
import type { RuleHit } from "@/lib/view";

const KIND: Record<string, { label: string; icon: IconName }> = { message: { label: "Message", icon: "message" }, call_group: { label: "Calls", icon: "phone" }, permission_screen: { label: "App permissions", icon: "eye" } };
const DOT = { high: "bg-severe", medium: "bg-warn", low: "bg-fg-3" } as const;
const time = (at: string | null) => (at && at.length >= 16 ? fmtWhen(at).split(", ")[1] : "—");

export default function TimelinePage() {
  const { app, view: v } = useView();
  const [rule, setRule] = useState<RuleHit | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const cats = useMemo(() => {
    const m: Record<string, number> = {};
    v?.incidents.forEach((i) => i.classification?.categories.forEach((c) => (m[c] = (m[c] ?? 0) + 1)));
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [v]);
  if (!app.result || !v) return <NoCase />;
  const shot = new Map(app.shots.map((s) => [s.id, s]));
  const mask = app.maskContacts;
  const list = filter ? v.incidents.filter((i) => i.classification?.categories.includes(filter as never)) : v.incidents;
  const days: [string, typeof list][] = [];
  for (const inc of list) { const d = inc.at ? inc.at.slice(0, 10) : "undated"; const last = days[days.length - 1]; if (last && last[0] === d) last[1].push(inc); else days.push([d, [inc]]); }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Case · Timeline" title={`${v.incidents.length} incidents, in order`} lead="Every incident with its date, what kind it was, and the rules that may apply. Open a rule to read the exact words and the official source."
        actions={<Switch checked={!mask} onChange={(on) => setMask(!on)} label="Show contacts' numbers" />} />

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
        <button onClick={() => setFilter(null)} aria-pressed={!filter} className={`h-7 rounded-full border px-3 text-[12.5px] font-medium transition ${!filter ? "border-fg bg-ink text-ink-fg" : "border-line text-fg-2 hover:text-fg"}`}>All <span className="font-mono text-[11px] opacity-70">{v.incidents.length}</span></button>
        {cats.map(([c, n]) => (
          <button key={c} onClick={() => setFilter(filter === c ? null : c)} aria-pressed={filter === c} className={`h-7 rounded-full border px-3 text-[12.5px] font-medium transition ${filter === c ? "border-fg bg-ink text-ink-fg" : "border-line text-fg-2 hover:text-fg"}`}>{CATEGORY_LABEL[c] ?? c} <span className="font-mono text-[11px] opacity-70">{n}</span></button>
        ))}
      </div>

      {v.counts.undatedEvents > 0 && <Banner tone="warn" title={`${v.counts.undatedEvents} item${v.counts.undatedEvents === 1 ? " has" : "s have"} no clear date`}>{v.counts.undatedEvents === 1 ? "It is" : "They are"} left out of the per-day counts. Set a date below if you know it.</Banner>}

      <div className="relative">
        {days.map(([d, incs]) => (
          <section key={d} className="relative pb-6 pl-8 sm:pl-10">
            <span aria-hidden className="absolute bottom-0 left-[7px] top-2 w-px bg-line sm:left-[11px]" />
            <div className="sticky top-14 z-10 -ml-8 mb-3 flex items-center gap-3 bg-bg/90 py-2 backdrop-blur sm:-ml-10">
              <span className="grid h-4 w-4 place-items-center rounded-[4px] border border-line-strong bg-surface sm:ml-1"><span className="h-1.5 w-1.5 rounded-[1px] bg-ok" /></span>
              <span className="font-mono text-[12.5px] text-fg">{d === "undated" ? "Date unclear" : fmtWhen(d)}</span>
              <span className="font-mono text-[11.5px] text-fg-3">{incs.length} incident{incs.length === 1 ? "" : "s"}</span>
            </div>
            <ol className="space-y-2.5">
              {incs.map((inc) => {
                const cl = inc.classification;
                const ev = v.events.find((e) => e.id === inc.id);
                const needsName = inc.type === "message" && inc.to_contact && !inc.recipient;
                const k = KIND[inc.type];
                return (
                  <li key={inc.id} className="panel relative p-4 sm:p-5">
                    <span aria-hidden className={`absolute -left-[29px] top-6 h-2 w-2 rounded-full ring-4 ring-bg sm:-left-[33px] ${DOT[(cl?.severity ?? "low") as keyof typeof DOT]}`} />
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <time className="font-mono text-[12.5px] text-fg">{time(inc.at)}</time>
                      <span className="flex items-center gap-1.5 text-[12.5px] text-fg-3"><Icon name={k.icon} size={13} />{k.label}</span>
                      {inc.type === "message" && inc.to_contact && <span className="flex items-center gap-1.5 text-[12.5px] text-fg-2"><Icon name="users" size={13} className="text-fg-3" />to {inc.recipient ? maskContact(inc.recipient, mask) : "someone in your contacts"}</span>}
                      {inc.type === "message" && inc.to_contact === false && <span className="text-[12.5px] text-fg-3">to you</span>}
                      <span className="ml-auto">{cl ? <SeverityBadge severity={cl.severity} /> : <Status tone="warn">Not sorted</Status>}</span>
                    </div>
                    <p className="mt-2.5 text-[14.5px] leading-relaxed text-fg">{cl?.summary ?? inc.text.slice(0, 160)}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {cl?.categories.map((c) => <CategoryChip key={c} category={c} />)}
                      {inc.hits.length > 0 && <span className="mx-1 h-4 w-px bg-line" />}
                      {inc.hits.map((h) => <RuleChip key={h.rule.id} hit={h} onOpen={setRule} />)}
                    </div>

                    <details className="group mt-3">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[12.5px] text-fg-3 hover:text-fg [&::-webkit-details-marker]:hidden"><Icon name="chevron-right" size={13} className="transition group-open:rotate-90" />{inc.type === "message" ? "The message" : "Details"}</summary>
                      <p className="well mt-2 whitespace-pre-wrap p-3 text-[13.5px] leading-relaxed text-fg-2">{inc.text}</p>
                      {inc.sender && <p className="mt-1.5 font-mono text-[11.5px] text-fg-3">from {maskContact(inc.sender, false)}</p>}
                    </details>

                    {(needsName || (inc.type === "message" && !inc.at)) && ev && (
                      <div className="mt-3 flex flex-wrap gap-3 border-t border-line pt-3">
                        {needsName && <label className="flex items-center gap-2 text-[13px] text-fg-2">Who got this?<input className="field !h-8 !w-40" placeholder="Name" onBlur={(e) => e.target.value.trim() && setOverride(inc.id, { recipient: e.target.value.trim() })} /></label>}
                        {!inc.at && <label className="flex items-center gap-2 text-[13px] text-fg-2">Date and time<input type="datetime-local" className="field !h-8 !w-auto" onChange={(e) => e.target.value && setOverride(inc.id, { at: e.target.value })} /></label>}
                      </div>
                    )}

                    {inc.sourceIds.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {inc.sourceIds.slice(0, 8).map((id) => shot.get(id) && (
                          <button key={id} onClick={() => setZoom(id)} aria-label={`Open screenshot ${shot.get(id)!.name}`} className="h-14 w-10 overflow-hidden rounded-[4px] border border-line transition hover:border-line-strong">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={shot.get(id)!.dataUrl} alt="" className="h-full w-full object-cover object-top" />
                          </button>
                        ))}
                        {inc.sourceIds.length > 8 && <span className="font-mono text-[11px] text-fg-3">+{inc.sourceIds.length - 8}</span>}
                        {inc.sourceIds.some((id) => id.startsWith("chat-")) && <span className="inline-flex h-6 items-center gap-1 rounded-full border border-line bg-surface-2 px-2 font-mono text-[11px] text-fg-2"><Icon name="message" size={12} />WhatsApp chat · line {inc.sourceIds.filter((id) => id.startsWith("chat-")).map((id) => id.slice(5)).slice(0, 3).join(", ")}</span>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
        {list.length === 0 && <p className="text-[13.5px] text-fg-3">No incidents in this category.</p>}
        <div className="flex items-center gap-3 pl-1"><Eyebrow>End of record</Eyebrow></div>
      </div>

      <RuleDrawer hit={rule} onClose={() => setRule(null)} />
      {zoom && shot.get(zoom) && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={() => setZoom(null)} role="dialog" aria-label="Screenshot">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot.get(zoom)!.dataUrl} alt={shot.get(zoom)!.name} className="max-h-full max-w-full rounded-lg border border-line" />
        </div>
      )}
    </div>
  );
}
