"use client";
/** The hero moment, replayed: 33 sample screenshots light up as they are read, then the case appears.
 *  Every number here is the real output of the fictional sample case (measured 16 Dec 2026) and is labelled as a replay. */
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ds/Icon";
import { Status, Eyebrow } from "@/components/ds/primitives";

const FILES = ["m01-mrs-okafor", "c01-calls", "t01-police", "m02-pastor-ben", "c02-calls", "m03-uncle-tunde", "l01-loan-offer", "c03-calls", "m04-aunty-ngozi", "t02-picture", "c04-calls", "m05-mr-bello", "p01-permissions", "c05-calls", "m06-ada", "t03-house", "c06-calls", "m07-emeka", "c07-calls", "m08-sister-grace", "d01-exact-copy-of-m03", "c08-calls", "m09-dr-yusuf", "t04-employer", "c09-calls", "m10-mrs-okafor", "c10-calls", "m11-pastor-ben", "d02-rescreenshot-of-m05", "c11-calls", "m12-mr-bello", "c12-calls", "c13-calls"];
const READ_S = 7.7; // measured: all 33 reads finished in 5.9 to 7.7 s after reasoning was switched off (PROGRESS.md, Prompt 7)
const FINAL = { messages: 16, calls: 63, contacts: 9 };

export function HeroWindow() {
  const [t, setT] = useState(0); // seconds of replay
  const [run, setRun] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setT(READ_S + 2); return; }
    let raf = 0, t0 = 0, started = false;
    const tick = (ts: number) => { if (!t0) t0 = ts; const s = (ts - t0) / 1000 * 1.15; setT(s); if (s < READ_S + 2) raf = requestAnimationFrame(tick); };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !started) { started = true; setT(0); raf = requestAnimationFrame(tick); } }, { threshold: 0.3 });
    if (ref.current) io.observe(ref.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [run]);

  const p = Math.min(1, t / READ_S);
  const lit = Math.round(p * FILES.length);
  const done = t >= READ_S;
  const showResult = t >= READ_S + 0.4;
  const n = (v: number) => Math.round(v * Math.min(1, p * 1.08));

  return (
    <div ref={ref} className="panel overflow-hidden !rounded-[20px] p-0">
      <div className="flex items-center gap-3 border-b border-line px-4 py-2.5">
        <span className="flex items-center gap-1.5 font-mono text-[12px] text-fg-3"><span className={`h-1.5 w-1.5 rounded-full bg-ok ${done ? "" : "live-dot"}`} />aabo / reading</span>
        <span className="ml-auto font-mono text-[11px] text-fg-3">Kobo Bridge (sample)</span>
        <button onClick={() => { setT(0); setRun((r) => r + 1); }} className="inline-flex items-center gap-1 rounded px-1.5 font-mono text-[11px] text-fg-3 hover:text-fg" aria-label="Replay"><Icon name="play" size={11} />replay</button>
      </div>

      <div className="grid gap-0 md:grid-cols-[1.35fr_1fr]">
        <div className="border-line p-4 sm:p-5 md:border-r">
          <div className="flex items-end justify-between gap-3">
            <div>
              <Eyebrow>{done ? "Reading finished" : "Reading"}</Eyebrow>
              <div className="t-stat mt-1.5 !text-[44px] text-fg sm:!text-[52px]" aria-live="off">{Math.min(t, READ_S).toFixed(1)}<span className="text-fg-3">s</span></div>
            </div>
            <div className="text-right font-mono text-[12px] text-fg-3">{lit} / {FILES.length} read</div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {([["Messages", n(FINAL.messages)], ["Calls", n(FINAL.calls)], ["Contacts", n(FINAL.contacts)]] as const).map(([l, v]) => (
              <div key={l} className="well px-2.5 py-2"><div className="t-stat !text-[22px] text-fg">{v}</div><div className="mt-1 text-[11px] text-fg-3">{l}</div></div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-9 gap-1 sm:grid-cols-11">
            {FILES.map((f, i) => {
              const on = i < lit;
              return (
                <div key={f} className={`relative aspect-[3/4] overflow-hidden rounded-[4px] border transition-[border-color,opacity] duration-300 ${on ? "border-ok/70" : "border-line opacity-45"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/sample-case/${f}.png`} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                  {on && <span className="absolute bottom-0.5 right-0.5 grid h-3 w-3 place-items-center rounded-full bg-ok text-white"><Icon name="check" size={8} strokeWidth={3} /></span>}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 bg-surface-2/40 p-4 sm:p-5">
          <Eyebrow>The case</Eyebrow>
          {!showResult ? (
            <div className="flex flex-1 flex-col justify-center gap-2.5" aria-hidden>
              {[64, 48, 56, 40].map((w, i) => <div key={i} className="h-[58px] rounded-lg border border-dashed border-line" style={{ opacity: 0.5 + i * 0.1, width: `${w + 40}%` }} />)}
            </div>
          ) : (
            <>
              <div className="rise rounded-lg border border-line bg-surface p-3.5" style={{ animationDelay: "0ms" }}>
                <div className="text-[12px] text-fg-3">True cost of a ₦10,000 loan</div>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2"><span className="t-stat text-[34px] text-fg">2,761%</span><span className="text-[13px] text-fg-2">a year</span></div>
                <div className="mt-2"><Status tone="severe" icon="alert" size="sm">₦8,500 received, ₦13,000 due in 7 days</Status></div>
              </div>
              <div className="rise rounded-lg border border-line bg-surface p-3.5" style={{ animationDelay: "120ms" }}>
                <div className="text-[12px] text-fg-3">FCCPC register</div>
                <div className="mt-1.5 text-[13.5px] leading-snug text-fg">Not found on the FCCPC register as of 16 Dec 2026</div>
                <div className="mt-2"><Status tone="warn" size="sm">Not found</Status></div>
              </div>
              <div className="rise grid grid-cols-2 gap-2.5" style={{ animationDelay: "240ms" }}>
                <div className="rounded-lg border border-line bg-surface p-3"><div className="t-stat !text-[24px] text-fg">32</div><div className="mt-1 text-[12px] text-fg-3">incidents, dated</div></div>
                <div className="rounded-lg border border-line bg-surface p-3"><div className="t-stat !text-[24px] text-fg">34</div><div className="mt-1 text-[12px] text-fg-3">calls or texts out of hours</div></div>
              </div>
            </>
          )}
        </div>
      </div>
      <NexusStrip calls={lit + (showResult ? 5 : 0)} total={FILES.length + 5} done={showResult} />
      <div className="border-t border-line px-4 py-2 font-mono text-[11px] text-fg-3">Replay of a measured run · sample case, fictional lender · 16 Dec 2026</div>
    </div>
  );
}

/** Which model Fireworks Nexus Auto picked for each call, as logged in the measured run (37 calls to one model, 1 to another). */
const MODEL_A = "deepseek-v4p1-flash-1214-ultrafast";
const MODEL_B = "glm-5p3-flash";
function NexusStrip({ calls, total, done }: { calls: number; total: number; done: boolean }) {
  const last = done ? "Match rules" : calls > 0 ? `Read screenshot ${calls}` : "waiting";
  return (
    <div className="flex flex-col gap-2 border-t border-line bg-surface-2/40 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex shrink-0 items-center gap-2">
        <span className={`h-1.5 w-1.5 rounded-full bg-ok ${done ? "" : "live-dot"}`} />
        <span className="text-[12.5px] font-medium text-fg">Fireworks Nexus</span>
        <span className="rounded border border-line bg-surface px-1.5 font-mono text-[11px] text-fg-2">model: &quot;auto&quot;</span>
      </div>
      <div className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-fg-3" aria-live="off">
        {done
          ? <><span className="text-fg-2">{MODEL_A}</span> ×37 · <span className="text-fg-2">{MODEL_B}</span> ×1</>
          : <>{last} <span className="text-line-strong">→</span> <span className="text-fg-2">{calls > 0 ? MODEL_A : "…"}</span></>}
      </div>
      <div className="flex shrink-0 items-center gap-2.5 font-mono text-[11.5px] text-fg-3">
        <span className="relative h-1 w-20 overflow-hidden rounded-full bg-line"><span className="absolute inset-y-0 left-0 rounded-full bg-ok transition-[width] duration-300" style={{ width: `${(calls / total) * 100}%` }} /></span>
        <span className="tabular-nums text-fg-2">{calls}/{total} calls</span>
      </div>
    </div>
  );
}
