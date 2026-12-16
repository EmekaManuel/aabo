"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useApp, reset } from "@/lib/store";
import { DISCLAIMER, OWE_LINE } from "@/lib/status";
import { RoutingPanel } from "./RoutingPanel";
import { btnGhost } from "./ui";

const NAV = [{ href: "/case", label: "Case" }, { href: "/timeline", label: "Timeline" }, { href: "/documents", label: "Documents" }, { href: "/ask", label: "Ask" }, { href: "/routing", label: "Routing" }];

export function AppShell({ children }: { children: ReactNode }) {
  const app = useApp();
  const path = usePathname();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const hasData = app.shots.length > 0 || app.result !== null;
  const showAside = app.logs.length > 0 && path !== "/routing";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-fg/10 bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="flex items-baseline gap-2"><span className="font-serif text-2xl text-accent">Aabo</span><span className="hidden text-xs opacity-60 sm:inline">Ààbò · protection</span></Link>
          {app.result && (
            <nav className="flex gap-1 text-sm">
              {NAV.map((n) => <Link key={n.href} href={n.href} className={`rounded-md px-3 py-1.5 ${path === n.href ? "bg-accent/15 text-accent" : "hover:bg-fg/5"}`}>{n.label}</Link>)}
            </nav>
          )}
          <div className="ml-auto">
            {hasData && (confirm
              ? <span className="flex items-center gap-2 text-sm"><span className="hidden sm:inline">Remove all screenshots and results?</span>
                  <button className="rounded-lg bg-severe px-3 py-2 text-sm font-medium text-white" onClick={() => { reset(); setConfirm(false); router.push("/"); }}>Yes, delete everything</button>
                  <button className={btnGhost} onClick={() => setConfirm(false)}>Cancel</button></span>
              : <button className={btnGhost} onClick={() => setConfirm(true)}>Delete everything</button>)}
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 py-6 lg:grid-cols-[1fr_20rem]">
        <main className={showAside ? "min-w-0" : "min-w-0 lg:col-span-2"}>{children}</main>
        {showAside && (
          <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
            <details open className="lg:[&>summary]:hidden"><summary className="mb-2 cursor-pointer text-sm opacity-70 lg:hidden">Routing</summary><RoutingPanel logs={app.logs} compact /></details>
            <Link href="/routing" className="mt-2 block text-xs text-accent hover:underline">Full routing details →</Link>
          </aside>
        )}
      </div>

      <footer className="border-t border-fg/10 px-4 py-5 text-center text-xs opacity-70">
        <p>{DISCLAIMER}</p>
        <p className="mt-1">{OWE_LINE}</p>
      </footer>
    </div>
  );
}
