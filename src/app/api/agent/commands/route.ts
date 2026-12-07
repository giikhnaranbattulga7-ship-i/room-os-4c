import { write } from "@/lib/db";
import { agentOk, j } from "@/lib/auth";
import { ACTIONS } from "@/lib/catalog";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!agentOk(req)) return j({ error: "Room token буруу" }, 401);
  const b = await req.json().catch(() => ({}));
  const pc_id = String(b.pc_id || "").slice(0, 12);
  const cmds = await write<{ id: string; action: string }[]>("command.claim", { pc_id });
  return j({ commands: (cmds || []).filter((c) => ACTIONS[c.action]).map((c) => ({ id: c.id, action: c.action })) });
}
