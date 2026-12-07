import { select } from "@/lib/db";
import { j } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const room = (new URL(req.url).searchParams.get("room") || "4C").replace(/[^A-Za-z0-9]/g, "");
  const [rooms, pcs, issues, commands, schedule] = await Promise.all([
    select(`rooms?id=eq.${room}`),
    select(`pcs?room_id=eq.${room}&order=seat.asc`),
    select(`issues?room_id=eq.${room}&order=created_at.desc&limit=60`),
    select(`commands?order=created_at.desc&limit=80`),
    select(`schedule?room_id=eq.${room}&order=weekday.asc,start_time.asc`),
  ]);
  return j({ room: (rooms as unknown[])[0] || null, pcs, issues, commands, schedule });
}
