"use client";
import { useEffect } from "react";
import { CATEGORY_LABEL } from "@/lib/format";
import type { RuleHit } from "@/lib/view";
import { buttonClass, Status, Eyebrow, SEVERITY } from "./ds/primitives";
import { Icon } from "./ds/Icon";

// Legacy class names, now mapped to the design system.
export const card = "panel p-5 sm:p-6";
export const btn = buttonClass("secondary", "md");
export const btnPrimary = buttonClass("primary", "md");
export const btnGhost = buttonClass("secondary", "md");

export function CategoryChip({ category }: { category: string; severity?: string }) {
  return <span className="inline-flex h-6 items-center rounded-full border border-line bg-surface-2 px-2 text-[12px] font-medium text-fg-2">{CATEGORY_LABEL[category] ?? category}</span>;
}
export function SeverityBadge({ severity }: { severity: string }) {
  const s = SEVERITY[severity] ?? SEVERITY.low;
  return <Status tone={s.tone} icon={s.icon}>{s.word}</Status>;
}
export function RuleChip({ hit, onOpen }: { hit: RuleHit; onOpen: (h: RuleHit) => void }) {
  return (
    <button onClick={() => onOpen(hit)} title={hit.rule.title}
      className="inline-flex h-6 max-w-full items-center gap-1 rounded-full border border-ok/35 bg-ok-soft px-2 text-[12px] font-medium text-ok-ink transition hover:border-ok/70">
      <Icon name="book" size={12} /><span className="truncate">{hit.rule.section}</span>
    </button>
  );
}

export function RuleDrawer({ hit, onClose }: { hit: RuleHit | null; onClose: () => void }) {
  useEffect(() => {
    if (!hit) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [hit, onClose]);
  if (!hit) return null;
  const r = hit.rule;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]" onClick={onClose}>
      <aside role="dialog" aria-label="Rule" className="rise flex h-full w-full max-w-[460px] flex-col overflow-y-auto border-l border-line bg-surface" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <Status tone="ok" icon="book">May apply · Verified</Status>
          <button onClick={onClose} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-fg-2 hover:bg-surface-2 hover:text-fg">Close <Icon name="x" size={14} /></button>
        </div>
        <div className="flex-1 p-5 sm:p-6">
          <div className="font-mono text-[12px] text-fg-3">{r.source} · {r.section}</div>
          <h2 className="t-title-lg mt-2 text-fg">{r.title}</h2>
          <div className="mt-5"><Eyebrow>The exact words</Eyebrow><blockquote className="mt-2 border-l-2 border-ok pl-4 text-[15px] italic leading-relaxed text-fg">“{r.quote}”</blockquote></div>
          <div className="mt-6"><Eyebrow>Why it may apply here</Eyebrow><p className="mt-2 text-[14px] text-fg-2">{hit.reason}</p></div>
          <dl className="mt-6 grid grid-cols-[110px_1fr] gap-y-2 border-t border-line pt-4 text-[13px]">
            <dt className="text-fg-3">Source</dt><dd className="text-fg-2">{r.source}</dd>
            <dt className="text-fg-3">Section</dt><dd className="font-mono text-[12.5px] text-fg-2">{r.section}</dd>
            <dt className="text-fg-3">Verified</dt><dd className="text-fg-2">{r.verified_on} by {r.verified_by}</dd>
          </dl>
          <a href={r.url} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "lg", "mt-6 w-full")}>Open the official text <Icon name="arrow-up-right" size={15} /></a>
        </div>
        <p className="border-t border-line px-5 py-4 text-[12px] text-fg-3">The regulators decide whether a rule was broken. This is general information, not legal advice.</p>
      </aside>
    </div>
  );
}
