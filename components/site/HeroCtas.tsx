"use client";
import { useEffect } from "react";
import { Button } from "@/components/ds/primitives";
import { useSample } from "./StartPanel";
import { openStart } from "./StartModal";

export function HeroCtas({ keys = true }: { keys?: boolean }) {
  const sample = useSample();
  useEffect(() => {
    if (!keys) return;
    // ↵ on the landing page (with nothing focused) opens Start, as the button's hint says.
    const k = (e: KeyboardEvent) => { if (e.key === "Enter" && document.activeElement === document.body) { e.preventDefault(); openStart(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [keys]);
  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
      <Button variant="primary" size="lg" kbd={keys ? "↵" : undefined} onClick={openStart}>Start your case</Button>
      <Button size="lg" icon="play" onClick={sample.run} loading={sample.busy}>{sample.busy ? "Loading sample…" : "Try with a sample case"}</Button>
    </div>
  );
}
