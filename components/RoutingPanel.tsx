"use client";
import { routingSummary } from "@/lib/pipeline";
import type { CallLogEntry } from "@/lib/nexus";
import { NGN_PER_USD_ASSUMED } from "@/lib/format";
import { Eyebrow } from "./ds/primitives";

const PURPOSE_LABEL: Record<string, string> = { screenshot_read: "Read screenshots", incident_classify: "Sort incidents", rule_match: "Match rules", terms_extract: "Loan terms", draft_docs: "Draft letters", ask: "Ask Aabo" };
const usd = (n: number) => (n < 0.01 ? "<$0.01" : "$" + n.toFixed(2));

export function RoutingPanel({ logs, live = false, compact = false }: { logs: CallLogEntry[]; compact?: boolean; live?: boolean }) {
  const cols = compact ? ["Purpose", "Calls", "p50"] : ["Purpose", "Calls", "p50", "Tokens/s", "Est. cost"];
  const rows = routingSummary(logs);
  const totalCost = logs.some((l) => l.est_cost_usd != null) ? logs.reduce((a, l) => a + (l.est_cost_usd ?? 0), 0) : null;
  const tin = logs.reduce((a, l) => a + l.tokens_in, 0), tout = logs.reduce((a, l) => a + l.tokens_out, 0);
  const models = Object.entries(logs.reduce((m, l) => ((m[l.model] = (m[l.model] ?? 0) + 1), m), {} as Record<string, number>)).sort((a, b) => b[1] - a[1]);
  const failed = logs.filter((l) => !l.ok).length;

  return (
    <section aria-label="Routing" className="panel overflow-hidden p-0">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <span className="flex items-center gap-2 t-label text-fg"><span className={`h-1.5 w-1.5 rounded-full ${logs.length ? "bg-ok" : "bg-fg-3"} ${live ? "live-dot" : ""}`} />Routed by Fireworks Nexus Auto</span>
        <span className="font-mono text-[11.5px] text-fg-3">model: &quot;auto&quot;</span>
      </div>
      {logs.length === 0 ? <p className="px-5 py-6 text-[13px] text-fg-3">Model calls will appear here as they happen.</p> : (
        <>
          <div className="space-y-2.5 px-5 py-4">
            <Eyebrow>Models chosen</Eyebrow>
            {models.map(([m, n]) => (
              <div key={m} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
                <span className="truncate font-mono text-[12px] text-fg" title={m}>{m}</span><span className="font-mono text-[12px] text-fg-2">{n} call{n === 1 ? "" : "s"}</span>
                <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-fg-2" style={{ width: `${(n / logs.length) * 100}%` }} /></span>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto border-t border-line">
            <table className={`w-full text-[13px] ${compact ? "" : "min-w-[520px]"}`}>
              <thead><tr className="text-left">{cols.map((h, i) => <th key={h} className={`t-eyebrow px-5 py-2.5 font-medium ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.purpose}>
                    <td className="px-5 py-2.5 text-fg">{PURPOSE_LABEL[r.purpose] ?? r.purpose}{!compact && <span className="ml-2 font-mono text-[11px] text-fg-3">{r.purpose}</span>}</td>
                    <td className="px-5 py-2.5 text-right font-mono text-[12.5px] text-fg-2">{r.calls}{r.failed ? <span className="text-warn-ink"> ({r.failed} failed)</span> : null}</td>
                    <td className="px-5 py-2.5 text-right font-mono text-[12.5px] text-fg-2">{(r.p50_latency_ms / 1000).toFixed(1)}s</td>
                    {!compact && <><td className="px-5 py-2.5 text-right font-mono text-[12.5px] text-fg-2">{r.tokens_per_s}</td>
                    <td className="px-5 py-2.5 text-right font-mono text-[12.5px] text-fg-2">{r.est_cost_usd == null ? "n/a" : usd(r.est_cost_usd)}</td></>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className={`grid divide-line border-t border-line ${compact ? "grid-cols-2 divide-x" : "grid-cols-3 divide-x"}`}>
            {[["Calls", `${logs.length}${failed ? ` (${failed} failed)` : ""}`], ...(compact ? [] : [["Tokens in / out", `${tin.toLocaleString()} / ${tout.toLocaleString()}`]]), ["Est. cost", totalCost == null ? "n/a" : `${usd(totalCost)} ≈ ₦${Math.max(1, Math.round(totalCost * NGN_PER_USD_ASSUMED)).toLocaleString()}`]].map(([k, v]) => (
              <div key={k} className="min-w-0 px-5 py-3.5"><dt className="t-eyebrow">{k}</dt><dd className="mt-1 truncate font-mono text-[13px] text-fg">{v}</dd></div>
            ))}
          </dl>
          {!compact && <p className="border-t border-line px-5 py-3 text-[12px] text-fg-3">Prices are approximate Fireworks list prices; the naira figure assumes ₦{NGN_PER_USD_ASSUMED.toLocaleString()} per dollar. Model names are exactly as each response reports them.</p>}
        </>
      )}
    </section>
  );
}
