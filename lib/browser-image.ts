/** Browser only. Resizes to at most 1280px on the long edge (JPEG) and hashes the ORIGINAL bytes with SHA-256. */
export interface PreparedImage { id: string; name: string; dataUrl: string; hash: string; originalBytes: number }

export async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function prepareFile(file: File, id: string, maxEdge = 1280): Promise<PreparedImage> {
  const buf = await file.arrayBuffer();
  const hash = await sha256Hex(buf);
  const bmp = await createImageBitmap(new Blob([buf], { type: file.type })); // throws for formats the browser cannot decode (e.g. HEIC on most browsers)
  const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { id, name: file.name, dataUrl, hash, originalBytes: buf.byteLength };
}
