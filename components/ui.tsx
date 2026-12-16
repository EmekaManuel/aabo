"use client";
import type { ReactNode } from "react";
import { CATEGORY_LABEL } from "@/lib/format";
import type { RuleHit } from "@/lib/view";

export const card = "rounded-xl border border-fg/15 bg-fg/[0.03] p-5";
export const btn = "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:opacity-40 disabled:cursor-not-allowed";
export const btnPrimary = `${btn} bg-accent text-white hover:brightness-110`;
export const btnGhost = `${btn} border border-fg/25 hover:bg-fg/5`;

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "warn" | "severe" }) {
  return (
    <div className={card}>
      <div className="text-xs uppercase tracking-wide opacity-60">{label}</div>
      <div className={`mt-1 break-words font-serif text-3xl leading-tight sm:text-4xl ${tone === "severe" ? "text-severe" : tone === "warn" ? "text-warn" : ""}`}>{value}</div>
      {sub && <div className="mt-1 text-sm opacity-70">{sub}</div>}
    </div>
  );
}

const SEV = { high: "border-severe text-severe", medium: "border-warn text-warn", low: "border-fg/30 opacity-80" } as const;
export function CategoryChip({ category, severity }: { category: string; severity: keyof typeof SEV }) {
  return <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${SEV[severity]}`}>{CATEGORY_LABEL[category] ?? category}</span>;
}

export function RuleChip({ hit, onOpen }: { hit: RuleHit; onOpen: (h: RuleHit) => void }) {
  return (
    <button onClick={() => onOpen(hit)} className="rounded-full border border-accent/60 bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent hover:bg-accent/20" title={hit.rule.title}>
      {hit.rule.section}
    </button>
  );
}

export function RuleDrawer({ hit, onClose }: { hit: RuleHit | null; onClose: () => void }) {
  if (!hit) return null;
  const r = hit.rule;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside role="dialog" aria-label="Rule" className="h-full w-full max-w-md overflow-y-auto bg-bg p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="float-right text-sm opacity-70 hover:opacity-100">Close ✕</button>
        <div className="text-xs uppercase tracking-wide text-accent">May apply</div>
        <h2 className="mt-1 font-serif text-2xl">{r.title}</h2>
        <p className="mt-4 text-sm"><span className="font-medium">Why it may apply here:</span> {hit.reason}</p>
        <blockquote className="mt-4 border-l-4 border-accent pl-3 text-sm italic">“{r.quote}”</blockquote>
        <dl className="mt-4 space-y-1 text-sm">
          <div><dt className="inline font-medium">Source: </dt><dd className="inline">{r.source}</dd></div>
          <div><dt className="inline font-medium">Section: </dt><dd className="inline">{r.section}</dd></div>
          <div><dt className="inline font-medium">Verified on: </dt><dd className="inline">{r.verified_on}</dd></div>
        </dl>
        <a href={r.url} target="_blank" rel="noopener noreferrer" className={`${btnGhost} mt-5`}>Open the official text ↗</a>
        <p className="mt-6 text-xs opacity-60">The regulators decide whether a rule was broken. This is general information, not legal advice.</p>
      </aside>
    </div>
  );
}
