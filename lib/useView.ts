"use client";
import { useMemo } from "react";
import { useApp } from "./store";
import { deriveView } from "./view";

export function useView() {
  const app = useApp();
  const view = useMemo(() => app.result ? deriveView({
    result: app.result, overrides: app.overrides, terms: app.terms, feesShown: app.feesShown,
    complainedOn: app.form.complained === "yes" && app.form.complainedOn ? app.form.complainedOn : null, registerOverride: app.registerOverride,
  }) : null, [app.result, app.overrides, app.terms, app.feesShown, app.form.complained, app.form.complainedOn, app.registerOverride]);
  return { app, view };
}
