import { write } from "@/lib/db";
import { adminOk, j } from "@/lib/auth";
import { ACTIONS } from "@/lib/catalog";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!adminOk(req)) return j({ error: "Админ PIN шаардлагатай" }, 401);
  const b = await req.json().catch(() => ({}));
  const items: { pc_id: string; action: string }[] = Array.isArray(b.items) ? b.items.slice(0, 200) : [];
  const ok = items.filter((i) => ACTIONS[i.action] && /^[A-Za-z0-9]{1,8}-\d{2}$/.test(i.pc_id));
  const created = [];
  for (const i of ok) created.push(await write("command.create", { pc_id: i.pc_id, action: i.action, label: ACTIONS[i.action].label, requested_by: String(b.by || "Багш").slice(0, 40) }));
  return j({ queued: created.length, rejected: items.length - ok.length });
}
