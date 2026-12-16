"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp, addFiles, removeShot, setForm, start, loadSample, loadChatSample, setChatAgent, removeChat } from "@/lib/store";
import { Icon } from "@/components/ds/Icon";
import { Button, Field, Eyebrow, Segmented } from "@/components/ds/primitives";

export function useSample() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); await loadSample(); setBusy(false); start(); router.push("/run"); };
  return { busy, run };
}
export function useChatSample() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); await loadChatSample(); setBusy(false); start(); router.push("/run"); };
  return { busy, run };
}

export function StartPanel({ bare = false }: { bare?: boolean }) {
  const app = useApp();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const sample = useSample();
  const chatSample = useChatSample();
  const chat = app.chat;
  const ready = app.shots.filter((s) => s.status !== "preparing" && s.status !== "unsupported").length;
  const preparing = app.shots.some((s) => s.status === "preparing");
  const unsupported = app.shots.filter((s) => s.status === "unsupported");
  const f = app.form;
  const go = () => { start(); router.push("/run"); };
  const canGo = (ready > 0 || !!chat?.agent) && !preparing;

  return (
    <div className={bare ? "overflow-hidden" : "panel overflow-hidden !rounded-[20px] p-0"}>
      <div className="grid lg:grid-cols-[1.25fr_1fr]">
        <div className="border-line p-5 sm:p-7 lg:border-r">
          <Eyebrow>Step 1 · Screenshots</Eyebrow>
          <div
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); addFiles([...e.dataTransfer.files]); }}
            className={`mt-3 rounded-xl border border-dashed p-6 text-center transition sm:p-9 ${over ? "border-ok bg-ok-soft/50" : "border-line-strong/70 bg-surface-2/40"}`}>
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-lg border border-line bg-surface text-fg-2"><Icon name="upload" size={18} /></span>
            <p className="mt-3 text-[15px] font-medium text-fg">Drag screenshots or a WhatsApp chat here</p>
            <p className="mx-auto mt-1 max-w-sm text-[13px] text-fg-3">Messages your contacts got, threats, call logs, the loan offer, the app&apos;s permission screen (PNG, JPEG or WebP). And the recovery agent&apos;s chat: in WhatsApp, open the chat, tap Export chat, and add the .zip.</p>
            <input ref={fileRef} type="file" accept="image/*,.zip,.txt,application/zip,text/plain" multiple hidden onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button icon="image" onClick={() => fileRef.current?.click()}>Choose files</Button>
              <Button variant="ghost" icon="play" onClick={sample.run} loading={sample.busy}>{sample.busy ? "Loading sample…" : "Try with a sample case"}</Button>
            </div>
            <button onClick={chatSample.run} disabled={chatSample.busy} className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] text-fg-3 underline decoration-line-strong underline-offset-4 transition hover:text-fg">
              <Icon name="message" size={13} />{chatSample.busy ? "Loading the sample chat…" : "Or try a sample WhatsApp chat"}
            </button>
          </div>
          {app.chatError && <p role="alert" className="mt-3 flex items-start gap-2 text-[13px] text-warn-ink"><Icon name="alert" size={14} className="mt-0.5 shrink-0" />{app.chatError}</p>}
          {chat && (
            <div className="mt-4 rounded-xl border border-line bg-surface-2/40 p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-surface text-fg-2"><Icon name="message" size={16} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-medium text-fg">{chat.fileName}</div>
                  <div className="font-mono text-[11px] text-fg-3">{chat.parsed.messages.length.toLocaleString()} messages · {chat.parsed.participants.length} people{chat.photos ? ` · ${chat.photos} photos` : ""} · read by code, in this tab</div>
                </div>
                <button aria-label="Remove chat" onClick={removeChat} className="grid h-7 w-7 place-items-center rounded-md text-fg-3 hover:bg-surface-2 hover:text-fg"><Icon name="x" size={14} /></button>
              </div>
              <label className="mt-3 block">
                <span className="t-label mb-1.5 block text-fg-2">Who is the lender&apos;s agent in this chat?</span>
                <select className="field" value={chat.agent ?? ""} onChange={(e) => setChatAgent(e.target.value)}>
                  {chat.parsed.participants.map((p) => <option key={p.name} value={p.name}>{p.name} ({p.count.toLocaleString()} messages)</option>)}
                </select>
                <span className="mt-1.5 block text-[12px] text-fg-3">Only their messages and calls go into your case. Your own messages stay out.</span>
              </label>
            </div>
          )}
          {app.shots.length > 0 && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-[13px]"><span className="text-fg-2">{ready} screenshot{ready === 1 ? "" : "s"} added{preparing ? " · preparing…" : ""}</span><span className="font-mono text-[11px] text-fg-3">stays in this tab</span></div>
              <div className="mt-2 grid grid-cols-6 gap-1.5 sm:grid-cols-10">
                {app.shots.map((s) => (
                  <div key={s.id} className="group relative aspect-[3/4] overflow-hidden rounded-[4px] border border-line bg-surface-2">
                    {s.dataUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.dataUrl} alt={s.name} className="h-full w-full object-cover object-top" /> : <div className="grid h-full place-items-center text-fg-3"><Icon name="clock" size={12} /></div>}
                    <button aria-label={`Remove ${s.name}`} onClick={() => removeShot(s.id)} className="absolute right-0.5 top-0.5 grid h-4 w-4 place-items-center rounded-full bg-black/70 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100"><Icon name="x" size={9} strokeWidth={2.4} /></button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {unsupported.length > 0 && <p role="alert" className="mt-3 flex items-start gap-2 text-[13px] text-warn-ink"><Icon name="alert" size={14} className="mt-0.5 shrink-0" />{unsupported.length} file{unsupported.length === 1 ? "" : "s"} couldn&apos;t be opened. {unsupported[0].error}</p>}
        </div>

        <div className="flex flex-col p-5 sm:p-7">
          <Eyebrow>Step 2 · A few details <span className="normal-case tracking-normal text-fg-3">(optional)</span></Eyebrow>
          <div className="mt-3 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Field label="App name"><input className="field" value={f.app} onChange={(e) => setForm({ app: e.target.value })} placeholder="Name on the app icon" /></Field>
            <Field label="Lender company"><input className="field" value={f.company} onChange={(e) => setForm({ company: e.target.value })} placeholder="If you know it" /></Field>
            <Field label="Date you got the money"><input type="date" className="field" value={f.loanDate} onChange={(e) => setForm({ loanDate: e.target.value })} /></Field>
            <Field label="State you live in"><input className="field" value={f.state} onChange={(e) => setForm({ state: e.target.value })} placeholder="e.g. Lagos" /></Field>
          </div>
          <div className="mt-4">
            <span className="t-label mb-1.5 block text-fg-2">Have you already complained to the lender?</span>
            <div className="flex flex-wrap items-center gap-3">
              <Segmented label="Already complained" value={f.complained || null} onChange={(v) => setForm({ complained: v })} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "Not yet" }]} />
              {f.complained === "yes" && <input type="date" aria-label="Date you complained" className="field !w-auto" value={f.complainedOn} onChange={(e) => setForm({ complainedOn: e.target.value })} />}
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3 lg:mt-auto lg:pt-6">
            <Button variant="primary" size="lg" iconRight="arrow-right" disabled={!canGo} onClick={go}>{ready === 0 && chat ? "Read my chat" : "Read my screenshots"}</Button>
            {ready === 0 && !chat && <span className="text-[13px] text-fg-3">Add at least one screenshot or a chat.</span>}
          </div>
        </div>
      </div>
      <div className="flex items-start gap-2.5 border-t border-line bg-surface-2/40 px-5 py-3.5 text-[12.5px] text-fg-3 sm:px-7">
        <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
        <p>Screenshots and chats open in your browser. Screenshots, and the agent&apos;s messages, go to our server, which passes them to Fireworks to be read. Aabo stores nothing: no database, no files. Close the tab or press “Delete everything” and it&apos;s gone. Contacts&apos; numbers are masked by default.</p>
      </div>
    </div>
  );
}
