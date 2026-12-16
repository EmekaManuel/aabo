"use client";
/** Theme toggle and ⌘K command menu. Theme preference is the only thing Aabo keeps in the browser (localStorage), never case data. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "./Icon";
import { Kbd } from "./primitives";

export type Theme = "dark" | "light";
export const THEME_SCRIPT = `try{document.documentElement.dataset.theme=localStorage.getItem("aabo-theme")||"dark"}catch(e){document.documentElement.dataset.theme="dark"}`;
export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("aabo-theme", t); } catch { /* private mode */ }
  window.dispatchEvent(new Event("aabo-theme"));
}
export function useTheme(): Theme {
  const [t, setT] = useState<Theme>("dark");
  useEffect(() => {
    const read = () => setT((document.documentElement.dataset.theme as Theme) || "dark");
    read(); window.addEventListener("aabo-theme", read); return () => window.removeEventListener("aabo-theme", read);
  }, []);
  return t;
}
export function ThemeToggle() {
  const t = useTheme();
  const next = t === "dark" ? "light" : "dark";
  return (
    <button onClick={() => setTheme(next)} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-3 transition hover:bg-surface-2 hover:text-fg">
      <Icon name={t === "dark" ? "sun" : "moon"} size={16} />
    </button>
  );
}

interface Item { id: string; label: string; group: string; icon: IconName; run: () => void; hint?: string }

export function CommandMenu({ extra = [] }: { extra?: Item[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setQ(""); setI(0); setOpen((o) => !o); }
      else if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => { setQ(""); setI(0); setOpen(true); };
    window.addEventListener("keydown", onKey); window.addEventListener("aabo-command", onOpen);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("aabo-command", onOpen); };
  }, []);

  const go = (href: string) => () => router.push(href);
  const base: Item[] = [
    { id: "start", label: "Start a case", group: "Go to", icon: "upload", run: () => { if (location.pathname === "/") window.dispatchEvent(new Event("aabo-start")); else router.push("/#start"); } },
    { id: "run", label: "Reading", group: "Go to", icon: "image", run: go("/run") },
    { id: "case", label: "Case overview", group: "Go to", icon: "layers", run: go("/case") },
    { id: "timeline", label: "Timeline", group: "Go to", icon: "timeline", run: go("/timeline") },
    { id: "documents", label: "Documents", group: "Go to", icon: "file", run: go("/documents") },
    { id: "ask", label: "Ask Aabo", group: "Go to", icon: "help", run: go("/ask") },
    { id: "routing", label: "Routing", group: "Go to", icon: "route", run: go("/routing") },
    { id: "verify", label: "Check an evidence pack", group: "Go to", icon: "shield", run: go("/verify") },
    { id: "theme", label: "Switch theme", group: "Actions", icon: "sun", run: () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark") },
    ...extra,
  ];
  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = s ? base.filter((x) => x.label.toLowerCase().includes(s)) : base;
    return q.trim() ? [...list, { id: "askq", label: `Ask Aabo: “${q.trim()}”`, group: "Ask", icon: "help" as IconName, run: go(`/ask?q=${encodeURIComponent(q.trim())}`) }] : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, extra]);

  if (!open) return null;
  const pick = (k: number) => { const it = items[k]; if (it) { setOpen(false); it.run(); } };
  let lastGroup = "";
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 px-4 pt-[14vh] backdrop-blur-[2px]" onClick={() => setOpen(false)}>
      <div role="dialog" aria-label="Command menu" className="w-full max-w-lg overflow-hidden rounded-xl border border-line bg-surface shadow-[0_24px_64px_-12px_rgb(0_0_0/0.6)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Icon name="search" size={16} className="text-fg-3" />
          <input ref={inputRef} autoFocus value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Go to a page, or type a question…" aria-label="Search"
            onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(items.length - 1, x + 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } if (e.key === "Enter") pick(i); }}
            className="h-12 flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-fg-3" />
          <Kbd>esc</Kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-1.5" role="listbox">
          {items.map((it, k) => {
            const head = it.group !== lastGroup ? (lastGroup = it.group) : null;
            return (
              <li key={it.id}>
                {head && <div className="t-eyebrow px-2.5 pb-1 pt-2.5">{head}</div>}
                <button role="option" aria-selected={k === i} onMouseEnter={() => setI(k)} onClick={() => pick(k)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13.5px] ${k === i ? "bg-surface-2 text-fg" : "text-fg-2"}`}>
                  <Icon name={it.icon} size={15} className="text-fg-3" /><span className="flex-1 truncate">{it.label}</span>{k === i && <Kbd>↵</Kbd>}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-3 border-t border-line px-4 py-2 text-[12px] text-fg-3"><span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> move</span><span className="flex items-center gap-1"><Kbd>↵</Kbd> open</span></div>
      </div>
    </div>
  );
}
export const openCommandMenu = () => window.dispatchEvent(new Event("aabo-command"));
