import { select } from "@/lib/db";
import { j } from "@/lib/auth";
import { isSeededIssue } from "@/lib/presence";
import type { Command, Issue, PC } from "@/lib/types";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const room = (new URL(req.url).searchParams.get("room") || "4C").replace(/[^A-Za-z0-9]/g, "");
  const [rooms, pcs, issues, schedule] = await Promise.all([
    select(`rooms?id=eq.${room}`),
    select<PC[]>(`pcs?room_id=eq.${room}&is_demo=eq.false&order=seat.asc`),
    select<Issue[]>(`issues?room_id=eq.${room}&order=created_at.desc&limit=60`),
    select(`schedule?room_id=eq.${room}&order=weekday.asc,start_time.asc`),
  ]);
  const ids = new Set(pcs.map((p) => p.id));
  const realIssues = issues.filter((i) => !isSeededIssue(i.title) && (!i.pc_id || ids.has(i.pc_id)));
  const commands = ids.size
    ? await select<Command[]>(`commands?pc_id=in.(${[...ids].join(",")})&order=created_at.desc&limit=80`)
    : [];
  return j({ room: (rooms as unknown[])[0] || null, pcs, issues: realIssues, commands, schedule });
}
