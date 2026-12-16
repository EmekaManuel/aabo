/** Tamper evidence for the evidence pack. Runs the same way in the browser and in Node (Web Crypto). No server involved.
 *  Pack fingerprint = SHA-256 of the sorted, unique SHA-256 hashes of every original file (screenshots and chat export), one per line. */
const HEX64 = /^[0-9a-f]{64}$/;

export async function sha256HexOf(data: ArrayBuffer | Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
  const d = await globalThis.crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const normaliseHashes = (hashes: string[]) => [...new Set(hashes.map((h) => h.trim().toLowerCase()).filter((h) => HEX64.test(h)))].sort();

export async function packFingerprint(hashes: string[]): Promise<string> {
  const list = normaliseHashes(hashes);
  if (!list.length) throw new Error("No file hashes to fingerprint.");
  return sha256HexOf(list.join("\n"));
}

/** Written into the PDF's Keywords field (stored as plain text), so /verify can read it back from the file. */
export const packKeywords = (fingerprint: string, hashes: string[]) => `aabo-pack-v1 fp:${fingerprint} files:${normaliseHashes(hashes).join(",")}`;

export function readPackKeywords(pdfText: string): { fingerprint: string; files: string[] } | null {
  const m = pdfText.match(/aabo-pack-v1 fp:([0-9a-f]{64}) files:((?:[0-9a-f]{64},?)+)/);
  return m ? { fingerprint: m[1], files: m[2].split(",").filter(Boolean) } : null;
}

export interface VerifyReport {
  fingerprintOk: boolean;
  /** Dropped files whose hash is listed in the pack. */
  matched: string[];
  /** Dropped files whose hash is NOT in the pack: edited, or not part of it. */
  unknown: string[];
  /** Hashes listed in the pack with no dropped file: not checked. */
  missing: string[];
}

/** Compares dropped files (by hash) with what the pack lists. */
export async function verifyAgainst(pack: { fingerprint: string; files: string[] }, dropped: string[]): Promise<VerifyReport> {
  const listed = new Set(normaliseHashes(pack.files));
  const got = normaliseHashes(dropped);
  const listOk = listed.size > 0 && (await packFingerprint([...listed])) === pack.fingerprint.toLowerCase();
  return {
    fingerprintOk: listOk,
    matched: got.filter((h) => listed.has(h)),
    unknown: got.filter((h) => !listed.has(h)),
    missing: [...listed].filter((h) => !got.includes(h)),
  };
}
