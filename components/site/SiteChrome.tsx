"use client";
import Link from "next/link";
import { useApp } from "@/lib/store";
import { DISCLAIMER, OWE_LINE, RULES_CHECKED_ON } from "@/lib/status";
import { fmtWhen } from "@/lib/format";
import { Logo, LogoMark, ButtonLink, Button, Status } from "@/components/ds/primitives";
import { ThemeToggle, CommandMenu } from "@/components/ds/chrome";
import { useSample } from "./StartPanel";
import { openStart } from "./StartModal";

const LINKS = [["How it works", "/#how"], ["Rules", "/#rules"], ["Nexus", "/#nexus"], ["Privacy", "/#trust"], ["FAQ", "/#faq"]] as const;

export function SiteHeader() {
  const app = useApp();
  const sample = useSample();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-md">
      <CommandMenu />
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-6 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
          {LINKS.map(([l, h]) => <a key={h} href={h} className="rounded-md px-2.5 py-1.5 text-[13.5px] text-fg-2 transition hover:text-fg">{l}</a>)}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <span className="hidden sm:contents">
            {app.result
              ? <ButtonLink href="/case" variant="secondary">Open your case</ButtonLink>
              : <Button variant="ghost" icon="play" onClick={sample.run} loading={sample.busy}>Try the sample</Button>}
          </span>
          <Button variant="primary" onClick={openStart}>Start your case</Button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ sources }: { sources: { label: string; href: string }[] }) {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-[13.5px] text-fg-2"><span className="accent-word text-[16px] text-fg">Ààbò</span> is Yoruba for protection. Owe money, not your dignity.</p>
          <div className="mt-4"><Status tone="ok" icon="book" size="sm">Rules checked {fmtWhen(RULES_CHECKED_ON)}</Status></div>
        </div>
        <FooterCol title="Product" links={[{ label: "Start your case", href: "/#start" }, { label: "How it works", href: "/#how" }, { label: "Check an evidence pack", href: "/verify" }, { label: "Ask Aabo", href: "/ask" }, { label: "FAQ", href: "/#faq" }]} />
        <FooterCol title="Official sources" links={sources} external />
        <FooterCol title="Built with" links={[{ label: "Fireworks Nexus Auto", href: "https://fireworks.ai/product/nexus" }, { label: "Fireworks Ultra-fast Buildathon, Dec 2026", href: "https://ultra-fast-buildathon.fireworks.ai/dashboard/full-week-unlock" }]} />
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-5 text-[12px] text-fg-3 sm:px-6 md:flex-row md:items-center md:justify-between">
          <p>{DISCLAIMER} {OWE_LINE}</p>
          <p className="flex items-center gap-2 whitespace-nowrap"><LogoMark size={14} lit={false} />“Kobo Bridge (sample)” is fictional.</p>
        </div>
      </div>
    </footer>
  );
}
function FooterCol({ title, links, external }: { title: string; links: { label: string; href: string }[]; external?: boolean }) {
  return (
    <div>
      <div className="t-eyebrow">{title}</div>
      <ul className="mt-3 space-y-2 text-[13.5px]">
        {links.map((l) => (
          <li key={l.label}>{external || l.href.startsWith("http")
            ? <a href={l.href} target="_blank" rel="noopener noreferrer" className="text-fg-2 hover:text-fg">{l.label} <span className="text-fg-3">↗</span></a>
            : <Link href={l.href} className="text-fg-2 hover:text-fg">{l.label}</Link>}</li>
        ))}
      </ul>
    </div>
  );
}
