"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp, start, retry } from "@/lib/store";
import { buildTimeline, computeCounts } from "@/lib/timeline";
import { RoutingPanel } from "@/components/RoutingPanel";
import { Icon, type IconName } from "@/components/ds/Icon";
import { PageHeader, ButtonLink, Button, Banner, Eyebrow, Spinner, Status } from "@/components/ds/primitives";
import type { ShotStatus } from "@/lib/store";

const STEPS = ["Read the evidence", "Build the timeline", "Sort incidents", "Match rules", "Case ready"];
function stepIndex(phase: string, stage: string, last: number) {
  if (phase === "done") return 4;
  if (phase === "reading") return 0;
  if (/timeline/i.test(stage)) return 1;
  if (/Sorting|register|loan terms/i.test(stage)) return 2;
  if (/Matching/i.test(stage)) return 3;
  return last;
}
const TILE: Record<ShotStatus, { ring: string; icon?: IconName; badge?: string }> = {
  ok: { ring: "border-ok/80", icon: "check", badge: "bg-ok text-white" },
  low: { ring: "border-warn/80", icon: "alert", badge: "bg-warn text-black" },
  failed: { ring: "border-severe/80", icon: "x", badge: "bg-severe text-white" },
  waiting: { ring: "border-line opacity-40" }, ready: { ring: "border-line" }, preparing: { ring: "border-line opacity-40" }, unsupported: { ring: "border-severe" },
};

export default function Run() {
  const app = useApp();
  const [now, setNow] = useState(() => Date.now());
  const running = app.phase === "reading" || app.phase === "analysing";
  useEffect(() => { if (!running) return; const t = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(t); }, [running]);
  const lastStep = useRef(0);
  const step = stepIndex(app.phase, app.stage, lastStep.current);
  lastStep.current = step;

  const counts = useMemo(() => computeCounts(buildTimeline(app.liveReadings).events), [app.liveReadings]);
  const shots = app.shots.filter((s) => s.status !== "unsupported");
  const read = shots.filter((s) => s.status === "ok" || s.status === "low").length;
  const failed = shots.filter((s) => s.status === "failed");
  const elapsed = app.startedAt ? (now - app.startedAt) / 1000 : 0;
  const busy = /busy/i.test(app.stage);

  const chat = app.chat;
  const chatLines = chat?.agent ? chat.parsed.messages.filter((m) => m.author === chat.agent).length : 0;
  if (app.shots.length === 0 && !chat) return (
    <div className="panel mx-auto mt-6 max-w-lg p-8 text-center">
      <Eyebrow>Reading</Eyebrow><h1 className="t-title mt-2 text-fg">Nothing to read yet</h1>
      <p className="mt-2 text-[14px] text-fg-2">Add some screenshots first, or try the sample case.</p>
      <ButtonLink href="/#start" variant="primary" size="lg" className="mt-6" iconRight="arrow-right">Add screenshots</ButtonLink>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Case · Reading" title={app.phase === "done" ? "Your case is ready" : app.phase === "idle" ? "Ready to read" : shots.length ? "Reading your screenshots" : "Reading your chat"}
        lead={chat ? "Code parses the WhatsApp chat in your browser; each screenshot is read by its own model call, in parallel. Nexus then sorts every message and matches it to the rules." : "Each screenshot is read by its own model call, in parallel. Code then dates, de-duplicates and counts everything."}
        actions={app.phase === "done" ? <ButtonLink href="/case" variant="primary" size="lg" iconRight="arrow-right">See your case</ButtonLink> : app.phase === "idle" ? <Button variant="primary" size="lg" iconRight="arrow-right" onClick={() => start()}>Read my screenshots</Button> : null} />

      <section className="panel grid overflow-hidden p-0 md:grid-cols-[1.2fr_1fr]">
        <div className="border-line p-5 sm:p-7 md:border-r">
          <Eyebrow>{!shots.length ? (app.phase === "done" ? "Case finished" : app.phase === "idle" ? "Ready" : "Elapsed") : app.readMs != null ? "Reading finished" : app.phase === "idle" ? "Ready" : "Elapsed"}</Eyebrow>
          <div className="t-stat mt-3 !text-[60px] sm:!text-[80px] text-fg" aria-live="polite">
            {!shots.length ? (app.phase === "done" ? ((app.totalMs ?? 0) / 1000).toFixed(1) : elapsed.toFixed(1)) : app.readMs != null ? (app.readMs / 1000).toFixed(1) : elapsed.toFixed(1)}<span className="text-fg-3">s</span>
          </div>
          <p className="mt-3 text-[14px] text-fg-2">
            {chat && <><span className="text-fg">{chatLines.toLocaleString()} chat line{chatLines === 1 ? "" : "s"}</span> (messages and calls) from the agent{shots.length ? " · " : ""}</>}
            {!shots.length ? null : app.readMs != null ? <><span className="text-fg">{read} screenshot{read === 1 ? "" : "s"}</span> read in {(app.readMs / 1000).toFixed(1)}s</> : `${read} of ${shots.length} read`}
            {app.phase === "done" && <> · whole case in <span className="text-fg">{((app.totalMs ?? 0) / 1000).toFixed(1)}s</span></>}
          </p>
          <div className="mt-6 grid grid-cols-3 gap-2">
            {([["Messages", counts.messages, "message"], ["Calls", counts.calls, "phone"], ["Contacts reached", counts.distinctContactsReached, "users"]] as const).map(([l, n, ic]) => (
              <div key={l} className="well px-3 py-3">
                <div className="flex items-center gap-1.5 text-fg-3"><Icon name={ic} size={13} /><span className="truncate text-[11.5px]">{l}</span></div>
                <div className="t-stat mt-2 !text-[28px] text-fg sm:!text-[32px]">{n}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-surface-2/40 p-5 sm:p-7">
          <Eyebrow>Steps</Eyebrow>
          <ol className="mt-4 space-y-3">
            {STEPS.map((s, i) => {
              const state = app.phase === "idle" ? "wait" : app.phase === "error" && i === step ? "error" : i < step || app.phase === "done" ? "done" : i === step ? "now" : "wait";
              return (
                <li key={s} className="flex items-center gap-3">
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${state === "done" ? "border-ok bg-ok text-white" : state === "now" ? "border-fg-2 text-fg" : state === "error" ? "border-severe bg-severe text-white" : "border-line text-fg-3"}`}>
                    {state === "done" ? <Icon name="check" size={13} strokeWidth={2.4} /> : state === "now" ? <Spinner size={12} /> : state === "error" ? <Icon name="x" size={12} strokeWidth={2.4} /> : <span className="font-mono text-[10px]">{i + 1}</span>}
                  </span>
                  <span className={`text-[14px] ${state === "wait" ? "text-fg-3" : "text-fg"}`}>{s}</span>
                  {state === "now" && <span className="ml-auto font-mono text-[11px] text-fg-3">{busy ? "retrying" : "working"}</span>}
                  {state === "done" && <span className="ml-auto font-mono text-[11px] text-ok-ink">done</span>}
                </li>
              );
            })}
          </ol>
          {busy && <div className="mt-4"><Status tone="warn" icon="clock">The service is busy, retrying</Status></div>}
        </div>
      </section>

      {failed.length > 0 && app.phase !== "reading" && (
        <Banner tone="warn" title={`${failed.length} screenshot${failed.length === 1 ? "" : "s"} couldn't be read`} action={<Button onClick={retry} icon="clock">Try again</Button>}>
          {failed.map((s) => s.name).slice(0, 4).join(", ")}{failed.length > 4 ? "…" : ""}. They are left out of your timeline. Try again, or add a clearer screenshot.
        </Banner>
      )}
      {app.phase === "error" && <Banner tone="severe" title="Aabo couldn't finish" action={<Button onClick={retry}>Try again</Button>}>{app.error}</Banner>}

      {chat && (
        <section className="panel flex flex-wrap items-center gap-4 p-5 sm:p-6">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-fg-2"><Icon name="message" size={18} /></span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><span className="t-title text-fg">WhatsApp chat</span><span className="truncate font-mono text-[11.5px] text-fg-3">{chat.fileName}</span></div>
            <p className="mt-0.5 text-[13.5px] text-fg-2">{chat.parsed.messages.length.toLocaleString()} lines parsed by code in your browser · {chatLines.toLocaleString()} from <span className="text-fg">{chat.agent ?? "no one chosen"}</span>{chat.photos ? ` · ${chat.photos} photo${chat.photos === 1 ? "" : "s"} read as screenshots` : ""}</p>
          </div>
          <Status tone={app.phase === "done" ? "ok" : "neutral"} icon={app.phase === "done" ? "check" : "clock"}>{app.phase === "done" ? "In your timeline" : "Parsed"}</Status>
        </section>
      )}

      <div className={shots.length ? "grid gap-6 xl:grid-cols-[1fr_400px]" : "grid gap-6"}>
        {shots.length === 0 ? null :
        <section className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Eyebrow>Screenshots · {shots.length}</Eyebrow>
            <div className="flex flex-wrap gap-1.5"><Status tone="ok" size="sm">Read</Status><Status tone="warn" size="sm">Unsure</Status><Status tone="severe" size="sm">Couldn&apos;t read</Status><Status tone="neutral" icon="circle-dashed" size="sm">Waiting</Status></div>
          </div>
          <div className="mt-4 grid grid-cols-6 gap-1.5 sm:grid-cols-9 lg:grid-cols-11 xl:grid-cols-9">
            {shots.map((s) => {
              const t = TILE[s.status];
              return (
                <div key={s.id} title={`${s.name}: ${s.status}`} className={`relative aspect-[3/4] overflow-hidden rounded-[5px] border-[1.5px] transition-[border-color,opacity] duration-300 ${t.ring}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.dataUrl} alt={s.name} className="h-full w-full object-cover object-top" />
                  {t.icon && <span className={`absolute bottom-1 right-1 grid h-4 w-4 place-items-center rounded-full ${t.badge}`}><Icon name={t.icon} size={10} strokeWidth={2.8} /></span>}
                </div>
              );
            })}
          </div>
        </section>}
        <RoutingPanel logs={app.logs} live={running} compact={shots.length > 0} />
      </div>
    </div>
  );
}
