"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useApp, reset, loadSample, loadChatSample, start } from "@/lib/store";
import { DISCLAIMER, OWE_LINE, RULES_CHECKED_ON } from "@/lib/status";
import { fmtWhen } from "@/lib/format";
import { Icon, type IconName } from "./ds/Icon";
import { Logo, Kbd, Button, Status } from "./ds/primitives";
import { CommandMenu, ThemeToggle, openCommandMenu } from "./ds/chrome";

const NAV: { group: string; items: { href: string; label: string; icon: IconName }[] }[] = [
  { group: "Case", items: [{ href: "/run", label: "Reading", icon: "image" }, { href: "/case", label: "Overview", icon: "layers" }, { href: "/timeline", label: "Timeline", icon: "timeline" }] },
  { group: "Act", items: [{ href: "/documents", label: "Documents", icon: "file" }, { href: "/ask", label: "Ask Aabo", icon: "help" }] },
  { group: "Nexus", items: [{ href: "/routing", label: "Routing", icon: "route" }] },
];
const TITLE: Record<string, string> = { "/run": "Reading", "/case": "Overview", "/timeline": "Timeline", "/documents": "Documents", "/ask": "Ask Aabo", "/routing": "Routing" };
const shortModel = (m: string) => m.replace(/^accounts\/[^/]+\/models\//, "").replace(/-\d{4}-.*$/, "");

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const app = useApp();
  const path = usePathname();
  const running = app.phase === "reading" || app.phase === "analysing";
  const counts: Record<string, string | undefined> = {
    "/run": app.shots.length ? `${app.shots.filter((s) => s.status === "ok" || s.status === "low").length}/${app.shots.filter((s) => s.status !== "unsupported").length}` : undefined,
    "/timeline": app.result ? String(app.result.incidents.length) : undefined,
    "/routing": app.logs.length ? String(app.logs.length) : undefined,
  };
  const models = Object.entries(app.logs.reduce((m, l) => ((m[l.model] = (m[l.model] ?? 0) + 1), m), {} as Record<string, number>)).sort((a, b) => b[1] - a[1]);
  const cost = app.logs.reduce((a, l) => a + (l.est_cost_usd ?? 0), 0);
  const caseName = app.form.app || (app.shots.length ? "Your case" : "No case yet");

  return (
    <div className="flex h-full flex-col gap-5 px-3 py-4">
      <div className="flex items-center justify-between px-2"><Logo /><ThemeToggle /></div>

      <div className="rounded-lg border border-line bg-surface px-3 py-2.5">
        <div className="t-eyebrow">Case</div>
        <div className="mt-1 truncate text-[13.5px] font-medium text-fg">{caseName}</div>
        <div className="mt-1.5">
          {running ? <Status tone="neutral" icon="clock" size="sm">Reading…</Status>
            : app.phase === "done" ? <Status tone="ok" size="sm">Ready</Status>
            : app.phase === "error" ? <Status tone="severe" size="sm">Stopped</Status>
            : <Status tone="neutral" icon="circle-dashed" size="sm">Not started</Status>}
        </div>
      </div>

      <button onClick={openCommandMenu} className="flex h-8 items-center gap-2 rounded-md border border-line bg-surface-2/60 px-2.5 text-[13px] text-fg-3 transition hover:text-fg">
        <Icon name="search" size={14} /><span className="flex-1 text-left">Search or ask</span><Kbd>⌘K</Kbd>
      </button>

      <nav aria-label="Case" className="flex flex-col gap-4">
        {NAV.map((g) => (
          <div key={g.group}>
            <div className="t-eyebrow px-2.5 pb-1.5">{g.group}</div>
            <ul className="flex flex-col gap-0.5">
              {g.items.map((n) => {
                const active = path === n.href;
                return (
                  <li key={n.href}>
                    <Link href={n.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                      className={`group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13.5px] transition ${active ? "bg-surface-2 text-fg shadow-[inset_0_0_0_1px_var(--line)]" : "text-fg-2 hover:bg-surface-2/60 hover:text-fg"}`}>
                      <Icon name={n.icon} size={15} className={active ? "text-fg" : "text-fg-3 group-hover:text-fg-2"} />
                      <span className="flex-1">{n.label}</span>
                      {counts[n.href] && <span className="font-mono text-[11px] text-fg-3">{counts[n.href]}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-3">
        <Link href="/routing" onClick={onNavigate} className="block rounded-lg border border-line bg-surface p-3 transition hover:border-line-strong/60">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[12px] font-medium text-fg"><span className={`h-1.5 w-1.5 rounded-full ${running ? "live-dot bg-ok" : app.logs.length ? "bg-ok" : "bg-fg-3"}`} />Nexus Auto</span>
            <span className="font-mono text-[11px] text-fg-3">{app.logs.length} calls</span>
          </div>
          {models.length > 0 ? (
            <div className="mt-2 space-y-1">
              {models.slice(0, 2).map(([m, n]) => (
                <div key={m} className="flex items-center gap-2 font-mono text-[11px] text-fg-3" title={m}>
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-1 rounded-full bg-fg-2" style={{ width: `${(n / app.logs.length) * 100}%` }} /></span>
                  <span className="w-[112px] truncate">{shortModel(m)}</span>
                </div>
              ))}
              <div className="pt-0.5 font-mono text-[11px] text-fg-3">est. ${cost.toFixed(2)}</div>
            </div>
          ) : <p className="mt-1.5 text-[12px] text-fg-3">Model calls appear here live.</p>}
        </Link>
        <div className="px-1"><Status tone="neutral" icon="book" size="sm">Rules checked {fmtWhen(RULES_CHECKED_ON)}</Status></div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const app = useApp();
  const path = usePathname();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const hasData = app.shots.length > 0 || app.result !== null;
  useEffect(() => setDrawer(false), [path]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[232px_1fr]">
      <CommandMenu extra={[
        { id: "sample", label: "Try the sample case (screenshots)", group: "Actions", icon: "play", run: async () => { await loadSample(); start(); router.push("/run"); } },
        { id: "sample-chat", label: "Try the sample WhatsApp chat", group: "Actions", icon: "message", run: async () => { await loadChatSample(); start(); router.push("/run"); } },
      ]} />
      <aside className="sticky top-0 hidden h-screen border-r border-line bg-bg lg:block"><Sidebar /></aside>
      {drawer && (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" onClick={() => setDrawer(false)}>
          <aside className="h-full w-[264px] overflow-y-auto border-r border-line bg-bg" onClick={(e) => e.stopPropagation()}><Sidebar onNavigate={() => setDrawer(false)} /></aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-[1120px] items-center gap-3 px-4 sm:px-6">
            <button className="-ml-1.5 inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-2 hover:bg-surface-2 lg:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}><Icon name="menu" size={18} /></button>
            <span className="lg:hidden"><Logo size={20} /></span>
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-[13px] lg:flex">
              <span className="text-fg-3">{app.form.app || "Case"}</span><Icon name="chevron-right" size={13} className="text-fg-3" /><span className="text-fg">{TITLE[path] ?? ""}</span>
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <button onClick={openCommandMenu} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-2 hover:bg-surface-2 lg:hidden" aria-label="Search"><Icon name="search" size={16} /></button>
              {hasData && (confirm
                ? <span className="flex items-center gap-2"><span className="hidden text-[13px] text-fg-2 sm:inline">Remove every screenshot and result?</span>
                    <Button variant="danger" icon="trash" onClick={() => { reset(); setConfirm(false); router.push("/"); }}>Yes, delete everything</Button>
                    <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button></span>
                : <Button variant="ghost" icon="trash" onClick={() => setConfirm(true)}>Delete everything</Button>)}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-8 sm:px-6 sm:py-10">{children}</main>

        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-[1120px] flex-col gap-1 px-4 py-5 text-[12px] text-fg-3 sm:px-6 md:flex-row md:justify-between">
            <p>{DISCLAIMER}</p><p>{OWE_LINE}</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
