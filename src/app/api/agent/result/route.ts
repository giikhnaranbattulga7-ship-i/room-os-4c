import { write } from "@/lib/db";
import { agentOk, j } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!agentOk(req)) return j({ error: "Room token буруу" }, 401);
  const b = await req.json().catch(() => ({}));
  await write("command.result", { id: b.id, status: b.ok ? "done" : "failed", output: String(b.output || "").slice(0, 4000) });
  return j({ ok: true });
}
