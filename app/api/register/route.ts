import { checkRegister, loadRegisterFromDisk, type RegisterRow } from "@/lib/register";
import { json } from "@/lib/api";

let rows: RegisterRow[] | null = null;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const app = typeof body?.app === "string" ? body.app.slice(0, 120) : undefined;
  const company = typeof body?.company === "string" ? body.company.slice(0, 160) : undefined;
  if (!app && !company) return json({ ok: false, error: "Give an app name or a company name." }, 400);
  rows ??= await loadRegisterFromDisk();
  return json({ ok: true, data: checkRegister(rows, { app, company }) });
}
