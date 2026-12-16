"use client";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ds/Icon";
import { buttonClass, Spinner, type ButtonSize, type ButtonVariant } from "@/components/ds/primitives";
import { useSample, useChatSample } from "./StartPanel";

const ITEMS: { id: "shots" | "chat"; icon: IconName; title: string; body: string }[] = [
  { id: "shots", icon: "image", title: "Screenshots", body: "33 screenshots: shaming texts to 9 contacts, threats, 63 calls, the loan offer." },
  { id: "chat", icon: "message", title: "WhatsApp chat export", body: "A 215-line chat with the recovery agent, parsed by code in your browser." },
];

/** "Try with a sample case" with a choice of sample: screenshots or a WhatsApp chat export. Both are fictional. */
export function SampleMenu({ label = "Try with a sample case", size = "md", variant = "secondary", align = "center", className = "" }:
  { label?: string; size?: ButtonSize; variant?: ButtonVariant; align?: "center" | "start" | "end"; className?: string }) {
  const shots = useSample();
  const chat = useChatSample();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const busy = shots.busy || chat.busy;

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  useEffect(() => { if (open) items.current[i]?.focus(); }, [open, i]);

  const pick = (id: "shots" | "chat") => { setOpen(false); (id === "shots" ? shots : chat).run(); };
  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => (x + 1) % ITEMS.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => (x - 1 + ITEMS.length) % ITEMS.length); }
    else if (e.key === "Escape" || e.key === "Tab") { setOpen(false); if (e.key === "Escape") btn.current?.focus(); }
  };
  const pos = align === "end" ? "right-0" : align === "start" ? "left-0" : "left-1/2 -translate-x-1/2";

  return (
    <div ref={box} className={`relative inline-flex ${className}`}>
      <button ref={btn} type="button" aria-haspopup="menu" aria-expanded={open} disabled={busy}
        onClick={() => { setI(0); setOpen((o) => !o); }}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI(0); setOpen(true); } }}
        className={buttonClass(variant, size)}>
        {busy ? <Spinner /> : <Icon name="play" size={size === "lg" ? 16 : 15} />}
        {busy ? (chat.busy ? "Loading the sample chat…" : "Loading sample…") : label}
        {!busy && <Icon name="chevron-down" size={14} className={`-mr-0.5 opacity-70 transition ${open ? "rotate-180" : ""}`} />}
      </button>
      {open && (
        <div role="menu" aria-label="Choose a sample" onKeyDown={onMenuKey}
          className={`rise absolute top-full z-50 mt-2 w-[min(330px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-surface p-1.5 text-left shadow-[0_20px_50px_-16px_rgb(0_0_0/0.55)] ${pos}`}>
          <div className="t-eyebrow px-2.5 pb-1.5 pt-1.5">Choose a sample · fictional lender</div>
          {ITEMS.map((it, k) => (
            <button key={it.id} ref={(el) => { items.current[k] = el; }} role="menuitem" tabIndex={k === i ? 0 : -1}
              onMouseEnter={() => setI(k)} onClick={() => pick(it.id)}
              className={`flex w-full items-start gap-3 rounded-lg px-2.5 py-2.5 text-left outline-none ${k === i ? "bg-surface-2" : ""}`}>
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-surface text-fg-2"><Icon name={it.icon} size={15} /></span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-medium text-fg">{it.title}</span>
                <span className="mt-0.5 block whitespace-normal text-[12.5px] leading-snug text-fg-3">{it.body}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
