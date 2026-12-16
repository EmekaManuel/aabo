import { pdf } from "@react-pdf/renderer";
import { createElement } from "react";
import { EvidencePack, registerFonts } from "./EvidencePack";
import { buildPackData } from "./data";
import type { State } from "../store";
import type { View } from "../view";

export async function downloadEvidencePack(app: State, v: View) {
  registerFonts(`${location.origin}/fonts`);
  const data = buildPackData(app, v);
  const blob = await pdf(createElement(EvidencePack, { d: data }) as any).toBlob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `aabo-evidence-pack${app.maskContacts ? "" : "-full"}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
