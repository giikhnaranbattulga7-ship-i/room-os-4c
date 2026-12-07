import { write } from "@/lib/db";
import { agentOk, j } from "@/lib/auth";
export const dynamic = "force-dynamic";
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? Math.round(v * 10) / 10 : null);
export async function POST(req: Request) {
  if (!agentOk(req)) return j({ error: "Room token буруу" }, 401);
  const b = await req.json().catch(() => null);
  if (!b || typeof b.seat !== "number" || b.seat < 1 || b.seat > 60) return j({ error: "seat (1-60) шаардлагатай" }, 400);
  const room = String(b.room || "4C").slice(0, 8).replace(/[^A-Za-z0-9]/g, "");
  const seat = Math.floor(b.seat);
  const tools: Record<string, string> = {};
  if (b.tools && typeof b.tools === "object") for (const [k, v] of Object.entries(b.tools)) if (typeof v === "string" && v) tools[k.slice(0, 30)] = v.slice(0, 30);
  const payload = {
    pc_id: `${room}-${String(seat).padStart(2, "0")}`, room_id: room, seat, label: `PC-${String(seat).padStart(2, "0")}`,
    row_no: Math.floor((seat - 1) / 5) + 1, col_no: ((seat - 1) % 5) + 1, is_demo: false,
    hostname: String(b.hostname || "").slice(0, 60), os: String(b.os || "").slice(0, 80), platform: String(b.platform || "").slice(0, 20),
    cpu_model: String(b.cpu_model || "").slice(0, 80), ram_gb: num(b.ram_gb), disk_gb: num(b.disk_gb), cpu_pct: num(b.cpu_pct),
    ram_pct: num(b.ram_pct), disk_free_gb: num(b.disk_free_gb), latency_ms: num(b.latency_ms), internet: b.internet !== false,
    idle_sec: num(b.idle_sec), power: b.power === "sleep" ? "sleep" : "on", agent_version: String(b.agent_version || "").slice(0, 12),
    ...(b.tools ? { tools } : {}),
  };
  try { await write("pc.heartbeat", payload); return j({ ok: true, pc_id: payload.pc_id }); }
  catch (e) { return j({ error: String(e) }, 500); }
}
