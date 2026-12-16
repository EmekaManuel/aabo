"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ds/Icon";
import { LogoMark } from "@/components/ds/primitives";
import { StartPanel } from "./StartPanel";

/** Opens the start form in a dialog. Any "#start" link (on this page or from /run, /case…) opens it too. */
export const openStart = () => window.dispatchEvent(new Event("aabo-start"));

export function StartModal() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const show = () => { back.current = document.activeElement as HTMLElement | null; setOpen(true); };
    const fromHash = () => { if (location.hash === "#start") { history.replaceState(null, "", location.pathname + location.search); show(); } };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href$='#start']");
      if (a) { e.preventDefault(); show(); }
    };
    fromHash();
    window.addEventListener("aabo-start", show);
    window.addEventListener("hashchange", fromHash);
    document.addEventListener("click", onClick);
    return () => { window.removeEventListener("aabo-start", show); window.removeEventListener("hashchange", fromHash); document.removeEventListener("click", onClick); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setTimeout(() => box.current?.querySelector<HTMLElement>("button, input")?.focus(), 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Tab" && box.current) { // keep focus inside the dialog
        const els = [...box.current.querySelectorAll<HTMLElement>("button:not([disabled]), input, a[href], [tabindex]:not([tabindex='-1'])")];
        const first = els[0], last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); back.current?.focus?.(); };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="start-title">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
      <div ref={box} className="rise relative flex max-h-[94vh] w-full max-w-[1040px] flex-col overflow-hidden rounded-t-[20px] border border-line bg-surface shadow-[0_30px_80px_-20px_rgb(0_0_0/0.6)] sm:rounded-[20px]">
        <div className="flex items-center gap-3 border-b border-line px-5 py-3.5 sm:px-7">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface text-fg"><LogoMark size={18} /></span>
          <div className="min-w-0 flex-1">
            <h2 id="start-title" className="text-[16px] font-medium text-fg">Start your <span className="accent-word text-[19px]">case</span></h2>
            <p className="text-[12.5px] text-fg-3">Free. About a minute. Harassment is not your fault.</p>
          </div>
          <button onClick={() => setOpen(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-md text-fg-3 transition hover:bg-surface-2 hover:text-fg"><Icon name="x" size={16} /></button>
        </div>
        <div className="overflow-y-auto"><StartPanel bare /></div>
      </div>
    </div>
  );
}
