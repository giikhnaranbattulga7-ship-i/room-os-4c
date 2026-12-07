import type { PC, PcProblem, PcResult, Readiness, Requirements } from "./types";
import { TOOL_FIX, TOOL_LABELS } from "./catalog";

export function cmpVer(a: string, b: string) {
  const pa = a.replace(/^v/, "").split(/[.\-]/).map((x) => parseInt(x) || 0);
  const pb = b.replace(/^v/, "").split(/[.\-]/).map((x) => parseInt(x) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
  return 0;
}
export const isLive = (pc: PC) => pc.online && !!pc.last_seen && Date.now() - new Date(pc.last_seen).getTime() < 25000;

export function evaluate(pcs: PC[], req: Requirements, ai: boolean, ms: number): Readiness {
  const results: PcResult[] = pcs.map((pc) => {
    const problems: PcProblem[] = [];
    if (pc.status === "broken") return { pc_id: pc.id, label: pc.label, state: "blocked", problems: [{ text: pc.note ? `Эвдэрсэн: ${pc.note}` : "Эвдэрсэн гэж бүртгэгдсэн", hard: true }], is_demo: pc.is_demo };
    if (!isLive(pc)) return { pc_id: pc.id, label: pc.label, state: "offline", problems: [{ text: "Холболтгүй (heartbeat ирэхгүй байна)", hard: true }], is_demo: pc.is_demo };
    if (pc.power === "sleep") problems.push({ text: "Sleep горимд байна", action: "wake" });
    const tools = pc.tools || {};
    for (const t of req.tools || []) {
      const have = tools[t.key]; const name = TOOL_LABELS[t.key] || t.key;
      if (!have) problems.push({ kind: `${name} суулгаагүй`, text: `${name} суулгаагүй`, action: TOOL_FIX[t.key], hard: !TOOL_FIX[t.key] });
      else if (t.min && cmpVer(have, t.min) < 0) problems.push({ kind: `${name} хуучин хувилбар`, text: `${name} ${have} → ${t.min}+ хэрэгтэй`, action: TOOL_FIX[t.key], hard: !TOOL_FIX[t.key] });
    }
    // eas needs node: order node first
    problems.sort((a, b) => (a.action === "install_node" ? -1 : 0) - (b.action === "install_node" ? -1 : 0));
    if (req.min_ram_gb && (pc.ram_gb || 0) < req.min_ram_gb) problems.push({ kind: "RAM бага", text: `RAM ${pc.ram_gb}GB < ${req.min_ram_gb}GB`, hard: true });
    if (req.min_disk_free_gb && (pc.disk_free_gb ?? 0) < req.min_disk_free_gb) problems.push({ kind: "Диск дүүрсэн", text: `Диск ${pc.disk_free_gb}GB сул < ${req.min_disk_free_gb}GB`, action: "clean_cache" });
    if (req.internet && pc.internet === false) problems.push({ text: "Интернэтгүй", hard: true });
    if (req.max_latency_ms && (pc.latency_ms || 0) > req.max_latency_ms) problems.push({ text: `Сүлжээ удаан (${pc.latency_ms}ms)`, hard: true });
    const dedup = problems.filter((p, i) => !p.action || problems.findIndex((q) => q.action === p.action) === i || true);
    const state = dedup.length === 0 ? "ready" : dedup.some((p) => p.hard) ? "blocked" : "fixable";
    return { pc_id: pc.id, label: pc.label, state, problems: dedup, is_demo: pc.is_demo };
  });
  results.sort((a, b) => a.label.localeCompare(b.label));
  const counts = { ready: 0, fixable: 0, blocked: 0, offline: 0, total: results.length };
  results.forEach((r) => counts[r.state]++);
  const score = counts.total ? Math.round((counts.ready / counts.total) * 100) : 0;
  const top: Record<string, number> = {};
  results.forEach((r) => r.problems.forEach((p) => { const k = p.kind || p.text; top[k] = (top[k] || 0) + 1; }));
  const topList = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} (${v})`).join(", ");
  const summary = `${counts.total} компьютерээс ${counts.ready} нь бэлэн (${score}%). ${counts.fixable} компьютерийг автоматаар засах боломжтой, ${counts.blocked} нь гараар засвар шаардлагатай, ${counts.offline} нь холболтгүй.` + (topList ? ` Гол асуудал: ${topList}.` : "");
  return { requirements: req, results, score, counts, summary, ai, ms };
}
