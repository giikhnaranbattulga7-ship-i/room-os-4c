import { select, write } from "@/lib/db";
import { j } from "@/lib/auth";
import type { Command, PC } from "@/lib/types";
export const dynamic = "force-dynamic";
// Drives the clearly-marked demo PCs and completes their queued fix commands.
export async function POST() {
  await write("demo.tick", { room_id: "4C" });
  const cutoff = new Date(Date.now() - 1800).toISOString();
  const cmds = await select<(Command & { pcs: PC })[]>(`commands?status=eq.queued&created_at=lt.${cutoff}&select=*,pcs!inner(*)&pcs.is_demo=eq.true&order=created_at.asc&limit=40`);
  const byPc = new Map<string, (Command & { pcs: PC })[]>();
  cmds.forEach((c) => byPc.set(c.pc_id, [...(byPc.get(c.pc_id) || []), c]));
  await Promise.all([...byPc.entries()].map(async ([pcId, list]) => {
    const pc = list[0].pcs; const tools = { ...(pc.tools || {}) }; let disk = pc.disk_free_gb ?? 0; let power = pc.power || "on"; let idle = pc.idle_sec ?? 0;
    await write("command.claim", { pc_id: pcId });
    for (const c of list) {
      let ok = true; let out = "";
      switch (c.action) {
        case "install_node": tools.node = "22.11.0"; tools.npm = "10.9.0"; out = "winget install OpenJS.NodeJS.LTS → Node.js v22.11.0 суулаа"; break;
        case "install_eas": if (!tools.node) { ok = false; out = "Node.js алга тул eas-cli суулгах боломжгүй"; } else { tools.eas = "16.3.0"; out = "npm i -g eas-cli → eas-cli/16.3.0"; } break;
        case "clean_cache": disk = Math.round((disk + 14.6) * 10) / 10; out = `npm cache clean --force → 14.6GB чөлөөллөө (сул: ${disk}GB)`; break;
        case "sleep": power = "sleep"; out = "Sleep горимд орлоо (демо)"; break;
        case "wake": power = "on"; idle = 0; out = "Компьютер сэрлээ (демо)"; break;
        default: out = "Дахин шалгалаа";
      }
      await write("command.result", { id: c.id, status: ok ? "done" : "failed", output: out });
    }
    await write("pc.patch", { id: pcId, tools, disk_free_gb: disk, power, idle_sec: idle });
  }));
  return j({ ok: true, processed: cmds.length });
}
