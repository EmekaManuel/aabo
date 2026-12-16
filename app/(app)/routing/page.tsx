"use client";
import { useApp } from "@/lib/store";
import { RoutingPanel } from "@/components/RoutingPanel";
import { NoCase } from "@/components/NoCase";
import { PageHeader } from "@/components/ds/primitives";

export default function RoutingPage() {
  const app = useApp();
  if (!app.logs.length) return <NoCase />;
  const running = app.phase === "reading" || app.phase === "analysing";
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Nexus · Routing" title="Which model did what" lead="Every model call in this case is its own request to Fireworks with model “auto”, so Nexus chooses per call. This is what it chose, measured on your run." />
      <RoutingPanel logs={app.logs} live={running} />
    </div>
  );
}
