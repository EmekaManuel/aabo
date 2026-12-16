"use client";
import { useSyncExternalStore } from "react";
import { prepareFile, sha256Hex } from "./browser-image";
import { parseWhatsAppChat, guessAgent, chatToReadings, type ParsedChat } from "./whatsapp";
import { runPipeline, type CaseResult } from "./pipeline";
import type { CallLogEntry } from "./nexus";
import type { Reading } from "./timeline";
import type { ScreenshotRead } from "./schemas";
import type { RegisterResult } from "./register";
import { initialTerms, type Override, type TermsState } from "./view";

export type ShotStatus = "preparing" | "ready" | "waiting" | "ok" | "low" | "failed" | "unsupported";
export interface Shot { id: string; name: string; dataUrl: string; hash: string; status: ShotStatus; error?: string; readAt?: string }
export interface Form { app: string; company: string; loanDate: string; state: string; complained: "yes" | "no" | ""; complainedOn: string }
/** An exported WhatsApp chat: parsed by code in the browser. Only the lender agent's lines are used. */
export interface ChatImport { fileName: string; hash: string; bytes: number; parsed: ParsedChat; agent: string | null; photos: number }
export type Phase = "idle" | "reading" | "analysing" | "done" | "error";

export interface State {
  shots: Shot[];
  chat: ChatImport | null;
  chatError: string | null;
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
  shots: [], chat: null, chatError: null, form: emptyForm, phase: "idle", stage: "", liveReadings: [], logs: [], startedAt: null, readMs: null, totalMs: null,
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

const isChatFile = (f: File) => /\.(zip|txt)$/i.test(f.name) || f.type === "application/zip" || f.type === "text/plain";

/** WhatsApp "Export chat": a .zip (chat text plus any photos) or a bare .txt. Photos inside go through the normal screenshot read. */
async function importChat(file: File) {
  try {
    const buf = await file.arrayBuffer();
    const hash = await sha256Hex(buf);
    let text = "", names = [file.name];
    const photos: File[] = [];
    if (/\.txt$/i.test(file.name) || file.type === "text/plain") text = new TextDecoder().decode(buf);
    else {
      const { default: JSZip } = await import("jszip");
      const zip = await JSZip.loadAsync(buf);
      const entries = Object.values(zip.files).filter((e) => !e.dir && !e.name.startsWith("__MACOSX"));
      const txt = entries.find((e) => /(^|\/)_chat\.txt$/i.test(e.name)) ?? entries.find((e) => /whatsapp chat.*\.txt$/i.test(e.name)) ?? entries.find((e) => /\.txt$/i.test(e.name));
      if (!txt) throw new Error("This .zip has no chat text file. In WhatsApp, open the chat, tap Export chat, and add the file it makes.");
      text = await txt.async("string"); names = [file.name, txt.name.split("/").pop()!];
      for (const e of entries.filter((e) => /\.(jpe?g|png|webp)$/i.test(e.name)).slice(0, 60)) {
        const ext = e.name.split(".").pop()!.toLowerCase();
        photos.push(new File([await e.async("blob")], e.name.split("/").pop()!, { type: ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg" }));
      }
    }
    const parsed = parseWhatsAppChat(text);
    if (!parsed.messages.length) throw new Error("No WhatsApp messages found in this file. Export the chat from WhatsApp (Export chat, Without media or Attach media) and add the file it makes.");
    set({ chat: { fileName: file.name, hash, bytes: buf.byteLength, parsed, agent: guessAgent(parsed, names), photos: photos.length }, chatError: null });
    if (photos.length) await addFiles(photos);
  } catch (e) {
    set({ chatError: e instanceof Error ? e.message : "Couldn't open this chat export." });
  }
}
export function setChatAgent(agent: string) { set((s) => (s.chat ? { chat: { ...s.chat, agent } } : {})); }
export function removeChat() { set({ chat: null, chatError: null }); }
export async function loadChatSample() {
  reset();
  const m = await (await fetch("/sample-case/manifest.json")).json();
  set({ form: { ...emptyForm, ...m.form }, sampleLoaded: true });
  const blob = await (await fetch("/sample-case/whatsapp-sample.zip")).blob();
  await importChat(new File([blob], "WhatsApp Chat - Recovery Kobo Bridge (sample).zip", { type: "application/zip" }));
}

export async function addFiles(files: File[]) {
  for (const f of files.filter((f) => isChatFile(f) && !f.type.startsWith("image/"))) await importChat(f);
  files = files.filter((f) => !isChatFile(f) || f.type.startsWith("image/"));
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
  const chatReadings = state.chat?.agent ? chatToReadings(state.chat.parsed, state.chat.agent) : [];
  if (!ready.length && !chatReadings.length) return;
  const token = ++runToken;
  const t0 = performance.now();
  set({ phase: ready.length ? "reading" : "analysing", stage: ready.length ? "Reading screenshots" : "Building the timeline", liveReadings: chatReadings, readMs: ready.length ? null : 0, logs: [], startedAt: Date.now(), totalMs: null, result: null, error: null, terms: null, registerOverride: null,
    shots: state.shots.map((s) => (ready.includes(s) ? { ...s, status: "waiting", error: undefined } : s)) });
  const byId = new Map(ready.map((s) => [s.id, s]));
  try {
    const result = await runPipeline(ready.map((s) => ({ id: s.id, name: s.name, dataUrl: s.dataUrl, hash: s.hash, originalBytes: 0 })), {
      app: state.form.app || undefined, company: state.form.company || undefined, loanDate: state.form.loanDate || undefined, state: state.form.state || undefined,
    }, {
      post: fetchPost, concurrency: 20, readCache, extraReadings: chatReadings,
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
