"use client";
import { useApp } from "@/lib/store";
import { RoutingPanel } from "@/components/RoutingPanel";
import { NoCase } from "@/components/NoCase";

export default function RoutingPage() {
  const app = useApp();
  if (!app.logs.length) return <NoCase />;
  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl sm:text-4xl">Routing</h1>
      <p className="max-w-2xl text-sm opacity-80">Every model call in this case went through Fireworks Nexus Auto, which chooses the model for each request. This is what it chose, measured on your run.</p>
      <RoutingPanel logs={app.logs} />
    </div>
  );
}
