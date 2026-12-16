"use client";
import { routingSummary } from "@/lib/pipeline";
import type { CallLogEntry } from "@/lib/nexus";
import { NGN_PER_USD_ASSUMED } from "@/lib/format";

const PURPOSE_LABEL: Record<string, string> = { screenshot_read: "Read screenshots", incident_classify: "Sort incidents", rule_match: "Match rules", terms_extract: "Loan terms", draft_docs: "Draft letters", ask: "Ask Aabo" };
const usd = (n: number) => (n < 0.01 ? "<$0.01" : "$" + n.toFixed(2));

export function RoutingPanel({ logs, compact = false }: { logs: CallLogEntry[]; compact?: boolean }) {
  const rows = routingSummary(logs);
  const totalCost = logs.some((l) => l.est_cost_usd != null) ? logs.reduce((a, l) => a + (l.est_cost_usd ?? 0), 0) : null;
  const tin = logs.reduce((a, l) => a + l.tokens_in, 0), tout = logs.reduce((a, l) => a + l.tokens_out, 0);
  const models = logs.reduce((m, l) => ((m[l.model] = (m[l.model] ?? 0) + 1), m), {} as Record<string, number>);
  const failed = logs.filter((l) => !l.ok).length;

  return (
    <section aria-label="Routing" className="rounded-xl border border-fg/15 bg-fg/[0.03] p-4 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-medium">Routing</h2>
        <span className="text-xs text-accent">Routed by Fireworks Nexus Auto</span>
      </div>
      {logs.length === 0 ? <p className="mt-3 opacity-60">Model calls will appear here as they happen.</p> : (
        <>
          <div className="mt-3 space-y-1.5">
            {Object.entries(models).sort((a, b) => b[1] - a[1]).map(([m, n]) => (
              <div key={m}>
                <div className="flex justify-between text-xs"><span className="truncate pr-2" title={m}>{m}</span><span>{n} call{n === 1 ? "" : "s"}</span></div>
                <div className="h-1.5 rounded bg-fg/10"><div className="h-1.5 rounded bg-accent" style={{ width: `${(n / logs.length) * 100}%` }} /></div>
              </div>
            ))}
          </div>
          <table className="mt-4 w-full text-xs">
            <thead><tr className="text-left opacity-60"><th className="pb-1 font-normal">Purpose</th><th className="pb-1 text-right font-normal">Calls</th>{!compact && <><th className="pb-1 text-right font-normal">p50</th><th className="pb-1 text-right font-normal">Tokens/s</th><th className="pb-1 text-right font-normal">Est. cost</th></>}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.purpose} className="border-t border-fg/10">
                  <td className="py-1">{PURPOSE_LABEL[r.purpose] ?? r.purpose}</td>
                  <td className="py-1 text-right">{r.calls}{r.failed ? <span className="text-warn"> ({r.failed} failed)</span> : null}</td>
                  {!compact && <><td className="py-1 text-right">{(r.p50_latency_ms / 1000).toFixed(1)}s</td><td className="py-1 text-right">{r.tokens_per_s}</td><td className="py-1 text-right">{r.est_cost_usd == null ? "n/a" : usd(r.est_cost_usd)}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 border-t border-fg/10 pt-2 text-xs">
            <div className="flex justify-between"><span>Total calls</span><span>{logs.length}{failed ? ` (${failed} failed)` : ""}</span></div>
            <div className="flex justify-between"><span>Tokens in / out</span><span>{tin.toLocaleString()} / {tout.toLocaleString()}</span></div>
            <div className="flex justify-between"><span>Estimated cost</span><span>{totalCost == null ? "n/a" : `${usd(totalCost)} (≈ ₦${Math.max(1, Math.round(totalCost * NGN_PER_USD_ASSUMED)).toLocaleString()})`}</span></div>
            {!compact && <p className="mt-2 opacity-60">Prices are approximate Fireworks list prices; the naira figure assumes ₦{NGN_PER_USD_ASSUMED.toLocaleString()} per dollar. Models are named as returned by each response.</p>}
          </div>
        </>
      )}
    </section>
  );
}
