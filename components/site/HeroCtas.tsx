"use client";
import { useEffect } from "react";
import { ButtonLink, Button } from "@/components/ds/primitives";
import { useSample } from "./StartPanel";

export function HeroCtas() {
  const sample = useSample();
  useEffect(() => {
    // ↵ on the landing page (with nothing focused) jumps to Start, as the button's hint says.
    const k = (e: KeyboardEvent) => { if (e.key === "Enter" && document.activeElement === document.body) document.getElementById("start")?.scrollIntoView(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
      <ButtonLink href="#start" variant="primary" size="lg" kbd="↵">Start your case</ButtonLink>
      <Button size="lg" icon="play" onClick={sample.run} loading={sample.busy}>{sample.busy ? "Loading sample…" : "Try with a sample case"}</Button>
    </div>
  );
}
