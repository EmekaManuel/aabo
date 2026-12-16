"use client";
import { useSyncExternalStore } from "react";
import { prepareFile } from "./browser-image";
import { runPipeline, type CaseResult } from "./pipeline";
import type { CallLogEntry } from "./nexus";
import type { Reading } from "./timeline";
import type { ScreenshotRead } from "./schemas";
import type { RegisterResult } from "./register";
import { initialTerms, type Override, type TermsState } from "./view";

export type ShotStatus = "preparing" | "ready" | "waiting" | "ok" | "low" | "failed" | "unsupported";
export interface Shot { id: string; name: string; dataUrl: string; hash: string; status: ShotStatus; error?: string; readAt?: string }
export interface Form { app: string; company: string; loanDate: string; state: string; complained: "yes" | "no" | ""; complainedOn: string }
export type Phase = "idle" | "reading" | "analysing" | "done" | "error";

export interface State {
  shots: Shot[];
  form: Form;
  phase: Phase;
  stage: string;
  liveReadings: Reading[];
  logs: CallLogEntry[];
  startedAt: number | null;
  readMs: number | null;
  totalMs: number | null;
  result: CaseResult | null;
  overrides: Record<string, Override>;
  terms: TermsState | null;
  feesShown: "yes" | "no" | null;
  registerOverride: RegisterResult | null;
  maskContacts: boolean;
  error: string | null;
  sampleLoaded: boolean;
  drafts: Partial<Record<"lender" | "fccpc" | "ndpc" | "contacts", { subject?: string; body?: string; english?: string; pidgin?: string; source: "model" | "template" }>>;
  lenderEmail: string;
  ndpcEmail: string;
  firstComplaintSent: boolean;
}

const emptyForm: Form = { app: "", company: "", loanDate: "", state: "", complained: "", complainedOn: "" };
const initial: State = {
  shots: [], form: emptyForm, phase: "idle", stage: "", liveReadings: [], logs: [], startedAt: null, readMs: null, totalMs: null,
  result: null, overrides: {}, terms: null, feesShown: null, registerOverride: null, maskContacts: true, error: null, sampleLoaded: false, drafts: {}, lenderEmail: "", ndpcEmail: "", firstComplaintSent: false,
};

let state: State = initial;
const listeners = new Set<() => void>();
const readCache = new Map<string, ScreenshotRead>();
let seq = 0;
let runToken = 0;

function set(p: Partial<State> | ((s: State) => Partial<State>)) {
  state = { ...state, ...(typeof p === "function" ? p(state) : p) };
  listeners.forEach((l) => l());
}
export const getState = () => state;
export function useApp(): State {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => initial);
}

const setShot = (id: string, patch: Partial<Shot>) => set((s) => ({ shots: s.shots.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

export async function addFiles(files: File[]) {
  const accepted = files.filter((f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|heic|heif)$/i.test(f.name));
  const fresh: Shot[] = accepted.map((f) => ({ id: `img-${++seq}`, name: f.name, dataUrl: "", hash: "", status: "preparing" }));
  set((s) => ({ shots: [...s.shots, ...fresh] }));
  let i = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (i < accepted.length) {
      const k = i++;
      try {
        const p = await prepareFile(accepted[k], fresh[k].id);
        setShot(fresh[k].id, { dataUrl: p.dataUrl, hash: p.hash, status: "ready" });
      } catch {
        setShot(fresh[k].id, { status: "unsupported", error: "This browser can't open this image (HEIC photos often can't be read). Save it as PNG or JPEG and add it again." });
      }
    }
  }));
}

export function removeShot(id: string) { set((s) => ({ shots: s.shots.filter((x) => x.id !== id) })); readCache.delete(id); }
export function setForm(p: Partial<Form>) { set((s) => ({ form: { ...s.form, ...p } })); }

export async function loadSample() {
  reset();
  const m = await (await fetch("/sample-case/manifest.json")).json();
  set({ form: { ...emptyForm, ...m.form }, sampleLoaded: true });
  const files = await Promise.all((m.files as string[]).map(async (f) => new File([await (await fetch(`/sample-case/${f}`)).blob()], f, { type: "image/png" })));
  await addFiles(files);
}

async function fetchPost(path: string, body: unknown) {
  // A hung request becomes an error after 75 s, which the pipeline then retries with backoff.
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(75_000) });
  if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function start() {
  const ready = state.shots.filter((s) => s.status !== "preparing" && s.status !== "unsupported" && s.dataUrl);
  if (!ready.length) return;
  const token = ++runToken;
  const t0 = performance.now();
  set({ phase: "reading", stage: "Reading screenshots", liveReadings: [], logs: [], startedAt: Date.now(), readMs: null, totalMs: null, result: null, error: null, terms: null, registerOverride: null,
    shots: state.shots.map((s) => (ready.includes(s) ? { ...s, status: "waiting", error: undefined } : s)) });
  const byId = new Map(ready.map((s) => [s.id, s]));
  try {
    const result = await runPipeline(ready.map((s) => ({ id: s.id, name: s.name, dataUrl: s.dataUrl, hash: s.hash, originalBytes: 0 })), {
      app: state.form.app || undefined, company: state.form.company || undefined, loanDate: state.form.loanDate || undefined, state: state.form.state || undefined,
    }, {
      post: fetchPost, concurrency: 20, readCache,
      onEvent: (e) => {
        if (token !== runToken) return;
        if (e.type === "read") {
          setShot(e.id, e.ok ? { status: (e.reading?.confidence ?? 1) < 0.6 ? "low" : "ok", readAt: new Date().toISOString() } : { status: "failed", error: "Couldn't read this screenshot." });
          if (e.ok && e.reading) {
            const s = byId.get(e.id)!, d = e.reading;
            set((st) => ({ liveReadings: [...st.liveReadings, { id: e.id, hash: s.hash, kind: d.kind, platform: d.platform, sender: d.sender, recipient: d.recipient, recipient_is_contact: d.recipient_is_contact, datetime: d.datetime, text: d.text, calls: d.calls, amounts_ngn: d.amounts_ngn, confidence: d.confidence }] }));
          }
          if (e.done === e.total) set({ readMs: performance.now() - t0, phase: "analysing" });
        } else if (e.type === "busy") set({ stage: "The service is busy, retrying" });
        else if (e.type === "log") set((st) => ({ logs: [...st.logs, e.log] }));
        else if (e.type === "stage") set({ stage: { timeline: "Building the timeline", classify: "Sorting incidents", match: "Matching rules", register: "Checking the register", terms: "Reading loan terms", done: "Done" }[e.stage] });
      },
    });
    if (token !== runToken) return;
    // screenshots that failed in the pipeline stay amber/red; the rest are green
    const failed = new Set(result.failures.map((f) => f.id));
    set((s) => ({ result, phase: "done", stage: "Done", totalMs: performance.now() - t0, terms: initialTerms(result, s.form.loanDate), shots: s.shots.map((x) => (failed.has(x.id) ? { ...x, status: "failed" as const, error: "Couldn't read this screenshot." } : x)) }));
  } catch (e) {
    if (token === runToken) set({ phase: "error", error: String(e) });
  }
}

export const retry = () => start();
export function setOverride(id: string, p: Override) { set((s) => ({ overrides: { ...s.overrides, [id]: { ...s.overrides[id], ...p } } })); }
export function setTerms(p: Partial<TermsState>) { set((s) => (s.terms ? { terms: { ...s.terms, ...p, confirmed: p.confirmed ?? false } } : {})); }
export function setFeesShown(v: "yes" | "no") { set({ feesShown: v }); }
export function setMask(v: boolean) { set({ maskContacts: v }); }
export async function checkRegisterNow(app: string, company: string) {
  set((s) => ({ form: { ...s.form, app, company } }));
  const r = await fetchPost("/api/register", { app: app || undefined, company: company || undefined });
  if (r.ok) set({ registerOverride: r.data });
}

/** Delete everything: screenshots, readings, results, form. Nothing is stored anywhere else. */
export function reset() {
  runToken++;
  readCache.clear();
  set({ ...initial, shots: [] });
}

// ---- Prompt 6: drafts, contact emails and Ask
export function setDraftsState(p: Partial<Pick<State, "drafts" | "lenderEmail" | "ndpcEmail" | "firstComplaintSent">>) { set(p as Partial<State>); }
export function addLog(l: CallLogEntry) { set((s) => ({ logs: [...s.logs, l] })); }
export { fetchPost };
