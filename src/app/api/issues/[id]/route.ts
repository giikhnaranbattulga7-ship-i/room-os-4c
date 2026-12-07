import { write } from "@/lib/db";
import { j } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const b = await req.json().catch(() => ({}));
  if (!["new", "progress", "done"].includes(b.status)) return j({ error: "status" }, 400);
  return j(await write("issue.status", { id, status: b.status }));
}
