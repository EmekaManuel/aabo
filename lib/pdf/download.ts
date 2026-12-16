import { pdf } from "@react-pdf/renderer";
import { createElement } from "react";
import { EvidencePack, registerFonts } from "./EvidencePack";
import { buildPackData } from "./data";
import { packFingerprint, packKeywords, normaliseHashes } from "../fingerprint";
import type { State } from "../store";
import type { View } from "../view";

/** Every original file in the pack: screenshots (SHA-256 of the original bytes) and the chat export. */
export function packFileHashes(app: Pick<State, "shots" | "chat">): string[] {
  return normaliseHashes([...app.shots.filter((s) => s.dataUrl && s.status !== "unsupported").map((s) => s.hash), ...(app.chat?.agent ? [app.chat.hash] : [])]);
}

export async function downloadEvidencePack(app: State, v: View) {
  registerFonts(`${location.origin}/fonts`);
  const hashes = packFileHashes(app);
  const fingerprint = hashes.length ? await packFingerprint(hashes) : null;
  const seal = fingerprint ? { fingerprint, keywords: packKeywords(fingerprint, hashes), verifyUrl: `${location.origin}/verify`, fileCount: hashes.length } : null;
  const data = buildPackData(app, v, new Date(), seal);
  const blob = await pdf(createElement(EvidencePack, { d: data }) as any).toBlob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `aabo-evidence-pack${app.maskContacts ? "" : "-full"}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
