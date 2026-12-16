"use client";
import { useRef, useState } from "react";
import { sha256HexOf, readPackKeywords, verifyAgainst, packFingerprint, type VerifyReport } from "@/lib/fingerprint";
import { Icon } from "@/components/ds/Icon";
import { Button, Banner, Status, Eyebrow, Field } from "@/components/ds/primitives";

interface Dropped { name: string; hash: string; isPack: boolean }
interface Pack { name: string; hash: string; fingerprint: string; files: string[] }

export function Verifier() {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pack, setPack] = useState<Pack | null>(null);
  const [files, setFiles] = useState<Dropped[]>([]);
  const [manual, setManual] = useState("");
  const [report, setReport] = useState<VerifyReport | null>(null);
  const [manualOk, setManualOk] = useState<boolean | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function add(list: File[]) {
    setBusy(true); setNote(null);
    let p = pack; const next = [...files];
    for (const f of list) {
      const buf = new Uint8Array(await f.arrayBuffer());
      const hash = await sha256HexOf(buf);
      if (/\.pdf$/i.test(f.name) || f.type === "application/pdf") {
        const kw = readPackKeywords(new TextDecoder("latin1").decode(buf));
        if (kw) { p = { name: f.name, hash, ...kw }; continue; }
        setNote(`${f.name} is a PDF but not an Aabo evidence pack with a fingerprint (packs made before this check was added have none). You can still paste the fingerprint below.`);
        continue;
      }
      if (!next.some((x) => x.hash === hash)) next.push({ name: f.name, hash, isPack: false });
    }
    setPack(p); setFiles(next);
    await check(p, next, manual);
    setBusy(false);
  }
  async function check(p: Pack | null, list: Dropped[], fp: string) {
    setReport(p && list.length ? await verifyAgainst(p, list.map((x) => x.hash)) : p ? await verifyAgainst(p, []) : null);
    const want = fp.trim().toLowerCase();
    setManualOk(!p && /^[0-9a-f]{64}$/.test(want) && list.length ? (await packFingerprint(list.map((x) => x.hash))) === want : null);
  }
  const clear = () => { setPack(null); setFiles([]); setReport(null); setManual(""); setManualOk(null); setNote(null); };

  const matched = new Set(report?.matched ?? []);
  const allGood = !!report && report.fingerprintOk && files.length > 0 && report.unknown.length === 0 && report.missing.length === 0;
  return (
    <div className="space-y-5">
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}
        className={`rounded-2xl border border-dashed p-8 text-center transition sm:p-10 ${over ? "border-ok bg-ok-soft/50" : "border-line-strong/70 bg-surface"}`}>
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface-2 text-fg-2"><Icon name="shield" size={20} /></span>
        <p className="mt-3 text-[15px] font-medium text-fg">Drop the evidence pack PDF and the original files</p>
        <p className="mx-auto mt-1 max-w-md text-[13px] text-fg-3">The screenshots and the WhatsApp .zip exactly as they were given to Aabo. Everything is checked in this browser tab; nothing is uploaded.</p>
        <input ref={ref} type="file" multiple hidden onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button icon="upload" loading={busy} onClick={() => ref.current?.click()}>Choose files</Button>
          {(pack || files.length > 0) && <Button variant="ghost" icon="x" onClick={clear}>Start again</Button>}
        </div>
      </div>
      {note && <Banner tone="warn" icon="alert">{note}</Banner>}

      {pack && report && (
        <div className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start gap-3">
            <span className="grid h-10 w-9 shrink-0 place-items-center rounded-[5px] border border-line bg-surface-2 text-fg-2"><Icon name="file" size={16} /></span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-medium text-fg">{pack.name}</div>
              <div className="font-mono text-[11px] text-fg-3">{pack.files.length} original file{pack.files.length === 1 ? "" : "s"} listed · this PDF&apos;s SHA-256 {pack.hash.slice(0, 16)}…</div>
            </div>
            {report.fingerprintOk ? <Status tone="ok" icon="check">File list intact</Status> : <Status tone="severe" icon="alert">File list altered</Status>}
          </div>
          <div className="mt-3 break-all rounded-lg border border-line bg-surface-2/50 px-3 py-2 font-mono text-[11.5px] text-fg-2">fingerprint {pack.fingerprint}</div>
        </div>
      )}

      {pack && report && files.length > 0 && (
        allGood ? <Banner tone="ok" icon="check" title="Every original file matches this evidence pack">{files.length === 1 ? "The file was not changed" : `None of the ${files.length} files was changed`} after Aabo read it.</Banner>
        : report.unknown.length ? <Banner tone="severe" icon="alert" title={report.unknown.length === 1 ? "1 file doesn't match" : `${report.unknown.length} files don't match`}>Either the file was changed after the pack was made (even re-saving or cropping changes it), or it is not part of this pack.</Banner>
        : <Banner tone="warn" icon="info" title={`${report.matched.length} of ${pack.files.length} file${pack.files.length === 1 ? "" : "s"} checked, all match`}>{report.missing.length} file{report.missing.length === 1 ? " in the pack was" : "s in the pack were"} not dropped here, so {report.missing.length === 1 ? "it was" : "they were"} not checked.</Banner>
      )}

      {!pack && files.length > 0 && (
        <div className="panel p-5 sm:p-6">
          <Field label="No pack PDF? Paste the fingerprint from its cover page" hint="64 letters and numbers, under “Pack fingerprint”.">
            <input className="field font-mono !text-[12px]" value={manual} onChange={(e) => { setManual(e.target.value); check(null, files, e.target.value); }} placeholder="e.g. 3f2a…" />
          </Field>
          {manualOk === true && <div className="mt-3"><Banner tone="ok" icon="check" title="These files are exactly the files in that pack">The fingerprint of the {files.length} files matches.</Banner></div>}
          {manualOk === false && <div className="mt-3"><Banner tone="severe" icon="alert" title="The fingerprint does not match">At least one file was changed, is missing, or is extra. Drop the PDF itself to see which.</Banner></div>}
        </div>
      )}

      {files.length > 0 && (
        <div className="panel p-0">
          <div className="border-b border-line px-5 py-3"><Eyebrow>Files checked · {files.length}</Eyebrow></div>
          <ul className="divide-y divide-line">
            {files.map((f) => (
              <li key={f.hash} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                <div className="min-w-0 flex-1"><div className="truncate text-[13.5px] text-fg">{f.name}</div><div className="truncate font-mono text-[11px] text-fg-3">{f.hash}</div></div>
                {pack ? (matched.has(f.hash) ? <Status tone="ok" icon="check" size="sm">Matches</Status> : <Status tone="severe" icon="alert" size="sm">Not in this pack</Status>) : <Status tone="neutral" size="sm">Hashed</Status>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[12.5px] leading-relaxed text-fg-3">What this proves: the files are byte-for-byte the same as when the pack was made. What it does not prove: when, where or by whom the screenshots were taken. The fingerprint is SHA-256 over the sorted SHA-256 hashes of the original files; anyone can recompute it with standard tools.</p>
    </div>
  );
}
