"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import QRCode from "qrcode";
import {
  Activity, AlertTriangle, BatteryCharging, Bot, Camera, Check, CheckCircle2, ChevronRight, Cpu, HardDrive, Loader2,
  Monitor, MoonStar, Power, Projector, Radio, RefreshCw, Sparkles, Wifi, WifiOff, Wrench, X, Zap,
} from "lucide-react";
import type { Command, Issue, PC, Readiness, Room, Slot } from "@/lib/types";
import { ACTIONS, PRESETS, TOOL_LABELS } from "@/lib/catalog";
import { ago, cn, ensurePin, fmt, supa } from "@/lib/client";

const isLive = (pc: PC, now: number) => pc.online && !!pc.last_seen && now - new Date(pc.last_seen).getTime() < 25000;
const IDLE_MIN = 15 * 60;

type State = { room: Room | null; pcs: PC[]; issues: Issue[]; commands: Command[]; schedule: Slot[] };

function useClock() { const [n, setN] = useState(() => Date.now()); useEffect(() => { const t = setInterval(() => setN(Date.now()), 1000); return () => clearInterval(t); }, []); return n; }

export default function Dashboard({ roomId }: { roomId: string }) {
  const [s, setS] = useState<State>({ room: null, pcs: [], issues: [], commands: [], schedule: [] });
  const [sel, setSel] = useState<string | null>(null);
  const [rd, setRd] = useState<Readiness | null>(null);
  const [rt, setRt] = useState<"connecting" | "live" | "off">("connecting");
  const [boot, setBoot] = useState(true);
  const [loadErr, setLoadErr] = useState("");
  const now = useClock();

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/state?room=${roomId}`, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      setS(await r.json()); setLoadErr("");
    } catch {
      setLoadErr("Самбарын өгөгдөл ачааллахад алдаа гарлаа. Сүлжээг шалгаад автоматаар дахин оролдож байна…");
    } finally { setBoot(false); }
  }, [roomId]);

  useEffect(() => {
    load();
    const sb = supa();
    const ch = sb.channel("room-" + roomId)
      .on("postgres_changes", { event: "*", schema: "public", table: "pcs" }, (p) => {
        const row = p.new as PC; if (!row?.id || row.room_id !== roomId) return;
        setS((st) => ({ ...st, pcs: st.pcs.some((x) => x.id === row.id) ? st.pcs.map((x) => (x.id === row.id ? { ...x, ...row } : x)) : [...st.pcs, row].sort((a, b) => (a.seat || 99) - (b.seat || 99)) }));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "issues" }, (p) => {
        const row = p.new as Issue; if (!row?.id) return;
        setS((st) => ({ ...st, issues: st.issues.some((x) => x.id === row.id) ? st.issues.map((x) => (x.id === row.id ? row : x)) : [row, ...st.issues] }));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "commands" }, (p) => {
        const row = p.new as Command; if (!row?.id) return;
        setS((st) => ({ ...st, commands: st.commands.some((x) => x.id === row.id) ? st.commands.map((x) => (x.id === row.id ? row : x)) : [row, ...st.commands].slice(0, 120) }));
      })
      .subscribe((status) => setRt(status === "SUBSCRIBED" ? "live" : status === "CLOSED" || status === "CHANNEL_ERROR" ? "off" : "connecting"));
    const poll = setInterval(load, 15000);
    const sim = setInterval(() => { if (document.visibilityState === "visible") fetch("/api/sim/tick", { method: "POST" }).catch(() => {}); }, 5000);
    fetch("/api/sim/tick", { method: "POST" }).catch(() => {});
    return () => { sb.removeChannel(ch); clearInterval(poll); clearInterval(sim); };
  }, [roomId, load]);

  const pcs = s.pcs;
  const live = pcs.filter((p) => isLive(p, now));
  const realAgents = pcs.filter((p) => !p.is_demo);
  const broken = pcs.filter((p) => p.status !== "working");
  const idle = live.filter((p) => p.power !== "sleep" && (p.idle_sec || 0) >= IDLE_MIN);
  const openIssues = s.issues.filter((i) => i.status !== "done");
  const selPc = pcs.find((p) => p.id === sel) || null;
  const rdMap = useMemo(() => new Map(rd?.results.map((r) => [r.pc_id, r]) || []), [rd]);

  const today = new Date(now); const wd = ((today.getDay() + 6) % 7) + 1; const hm = today.toTimeString().slice(0, 5);
  const todays = s.schedule.filter((x) => x.weekday === wd);
  const current = todays.find((x) => x.start_time <= hm && hm < x.end_time);
  const next = todays.find((x) => x.start_time > hm);

  return (
    <div className="min-h-screen grid-bg">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-[#05070d]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-5 py-3">
          <a href="/" className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-black shadow-lg shadow-emerald-500/20"><Radio className="h-5 w-5" /></div>
            <div className="leading-tight"><div className="font-semibold tracking-tight">Room OS</div><div className="text-[11px] text-white/45">ISMD · {s.room?.name || roomId}</div></div>
          </a>
          <div className="ml-2 hidden items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-xs md:flex">
            <span className={cn("live-dot h-2 w-2 rounded-full", rt === "live" ? "bg-emerald-400 text-emerald-400" : rt === "connecting" ? "bg-amber-400 text-amber-400" : "bg-red-400 text-red-400")} />
            {rt === "live" ? "Realtime холбогдсон" : rt === "connecting" ? "Холбогдож байна…" : "Polling горим"}
          </div>
          <div className="ml-auto hidden text-right text-xs md:block">
            {current ? <div><span className="text-white/45">Одоо: </span><b className="text-emerald-300">{current.course_code}</b> {current.course_name} · {current.end_time} хүртэл</div>
              : <div className="text-white/45">Одоо хичээлгүй</div>}
            {next && <div className="text-white/45">Дараагийн: <b className="text-white/80">{next.course_code}</b> {next.start_time}</div>}
          </div>
          <div className="font-mono text-3xl tabular-nums tracking-tight text-white sm:text-4xl">{today.toTimeString().slice(0, 8)}</div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-5 px-5 py-5">
        {loadErr && <div className="rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">{loadErr}</div>}
        {boot && !s.pcs.length && <div className="glass rounded-2xl px-4 py-8 text-center text-white/60"><Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-cyan-300" />Самбарыг ачааллаж байна…</div>}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Kpi icon={<Activity className="h-4 w-4" />} label="Онлайн" value={`${live.length}/${pcs.length}`} sub={`${realAgents.filter((p) => isLive(p, now)).length} бодит агент · ${pcs.length - realAgents.length} демо`} tone="g" />
          <Kpi icon={<Sparkles className="h-4 w-4" />} label="Бэлэн байдал" value={rd ? `${rd.score}%` : "—"} sub={rd ? rd.requirements.course || rd.requirements.title : "AI шалгалт хийгээгүй"} tone={rd ? (rd.score >= 80 ? "g" : rd.score >= 50 ? "a" : "r") : "n"} />
          <Kpi icon={<AlertTriangle className="h-4 w-4" />} label="Эвдрэл / засвар" value={String(broken.length)} sub={`${openIssues.length} нээлттэй тасалбар`} tone={broken.length ? "r" : "g"} />
          <Kpi icon={<MoonStar className="h-4 w-4" />} label="Хоосон асаалттай" value={String(idle.length)} sub="15+ мин ашиглагдаагүй" tone={idle.length ? "a" : "g"} />
          <Kpi icon={<Wrench className="h-4 w-4" />} label="Автомат засвар" value={String(s.commands.filter((c) => c.status === "done").length)} sub={`${s.commands.filter((c) => c.status === "queued" || c.status === "running").length} хийгдэж байна`} tone="n" />
        </section>

        <section className="grid gap-5 xl:grid-cols-[1fr_440px]">
          <SeatMap pcs={pcs} now={now} rdMap={rdMap} commands={s.commands} onSelect={setSel} selected={sel} rd={rd} />
          <AiPanel roomId={roomId} rd={rd} setRd={setRd} commands={s.commands} />
        </section>

        <section className="grid gap-5 xl:grid-cols-[1fr_440px]">
          <Tickets issues={s.issues} onChange={(i) => setS((st) => ({ ...st, issues: st.issues.map((x) => (x.id === i.id ? i : x)) }))} />
          <div className="space-y-5">
            <Energy idle={idle} />
            <Feed commands={s.commands} pcs={pcs} />
          </div>
        </section>
      </main>

      <AnimatePresence>{selPc && <Drawer pc={selPc} now={now} rd={rdMap.get(selPc.id)} issues={s.issues.filter((i) => i.pc_id === selPc.id)} commands={s.commands.filter((c) => c.pc_id === selPc.id)} onClose={() => setSel(null)} />}</AnimatePresence>
    </div>
  );
}

function Kpi({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: string; sub: string; tone: "g" | "a" | "r" | "n" }) {
  const c = { g: "text-emerald-300", a: "text-amber-300", r: "text-red-300", n: "text-cyan-300" }[tone];
  return (
    <div className="glass rounded-2xl p-4">
      <div className="flex items-center gap-2 text-xs text-white/50"><span className={c}>{icon}</span>{label}</div>
      <motion.div key={value} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} className={cn("mt-1 text-4xl font-semibold tabular-nums tracking-tight xl:text-5xl", c)}>{value}</motion.div>
      <div className="mt-0.5 truncate text-xs text-white/40">{sub}</div>
    </div>
  );
}

function pcTone(pc: PC, now: number) {
  if (pc.status === "broken") return "r";
  if (!isLive(pc, now)) return "off";
  if (pc.status === "repair") return "a";
  if (pc.power === "sleep") return "sleep";
  if ((pc.disk_free_gb ?? 99) < 10 || (pc.cpu_pct || 0) > 90 || pc.internet === false) return "a";
  return "g";
}

function SeatMap({ pcs, now, rdMap, commands, onSelect, selected, rd }: { pcs: PC[]; now: number; rdMap: Map<string, Readiness["results"][number]>; commands: Command[]; onSelect: (id: string) => void; selected: string | null; rd: Readiness | null }) {
  const rdHeader = rd ? (
    <div className={cn("mb-4 rounded-2xl border px-4 py-3", rd.score >= 80 ? "border-emerald-400/30 bg-emerald-400/[0.06]" : rd.score >= 50 ? "border-amber-400/30 bg-amber-400/[0.06]" : "border-red-400/30 bg-red-400/[0.06]")}>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="text-xl font-semibold tracking-tight">{rd.requirements.course || "Шалгалт"} ({rd.requirements.tools.map((t) => (TOOL_LABELS[t.key] || t.key).replace(" (EAS CLI)", "") + (t.min ? " " + t.min.split(".")[0] + "+" : "")).join(", ")}):</span>
        <span className="text-2xl font-bold tabular-nums">{rd.counts.ready}/{rd.counts.total} бэлэн</span>
      </div>
      <div className="mt-1 truncate text-xs text-white/55">{rd.results.filter((r) => r.state !== "ready").slice(0, 8).map((r) => `${r.label}: ${r.problems[0]?.text}`).join(" · ")}</div>
    </div>) : null;
  const seats = pcs.filter((p) => p.seat && p.seat <= 25);
  const extra = pcs.filter((p) => !p.seat || p.seat > 25);
  const busy = new Set(commands.filter((c) => c.status === "queued" || c.status === "running").map((c) => c.pc_id));
  return (
    <div className="glass relative rounded-3xl p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div><h2 className="text-xl font-semibold tracking-tight sm:text-2xl">4C · Дижитал ихэр</h2><p className="text-sm text-white/55">Компьютер бүр 5 секунд тутам өөрийн төлөвөө илгээнэ</p></div>
        <div className="ml-auto flex flex-wrap gap-3 text-[11px] text-white/55">
          <Legend c="bg-emerald-400" t="Хэвийн" /><Legend c="bg-amber-400" t="Анхааруулга" /><Legend c="bg-red-400" t="Эвдэрсэн" /><Legend c="bg-indigo-400" t="Sleep" /><Legend c="bg-white/25" t="Холболтгүй" />
          <span className="flex items-center gap-1.5"><span className="rounded bg-cyan-400/15 px-1 text-[9px] font-bold text-cyan-300">LIVE</span>бодит агент</span>
        </div>
      </div>
      {rdHeader}
      <div className="mx-auto mb-5 flex max-w-md items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] py-2 text-xs text-white/50"><Projector className="h-4 w-4" />Самбар · Проектор · Багшийн ширээ</div>
      <div className="grid grid-cols-5 gap-3">
        {Array.from({ length: 25 }, (_, i) => i + 1).map((seat) => {
          const pc = seats.find((p) => p.seat === seat);
          if (!pc) return <div key={seat} className="aspect-[4/3] rounded-2xl border border-dashed border-white/10" />;
          return <Tile key={pc.id} pc={pc} now={now} r={rdMap.get(pc.id)} busy={busy.has(pc.id)} onClick={() => onSelect(pc.id)} active={selected === pc.id} />;
        })}
      </div>
      {extra.length > 0 && <div className="mt-4 grid grid-cols-5 gap-3">{extra.map((pc) => <Tile key={pc.id} pc={pc} now={now} r={rdMap.get(pc.id)} busy={busy.has(pc.id)} onClick={() => onSelect(pc.id)} active={selected === pc.id} />)}</div>}
    </div>
  );
}
const Legend = ({ c, t }: { c: string; t: string }) => <span className="flex items-center gap-1.5"><span className={cn("h-2 w-2 rounded-full", c)} />{t}</span>;

function Tile({ pc, now, r, busy, onClick, active }: { pc: PC; now: number; r?: Readiness["results"][number]; busy: boolean; onClick: () => void; active: boolean }) {
  const base = pcTone(pc, now);
  const tone = r && base !== "off" && base !== "r" ? (r.state === "ready" ? "g" : r.state === "fixable" ? "a" : r.state === "offline" ? "off" : "r") : base;
  const ring = { g: "border-emerald-400/30 bg-emerald-400/[0.06]", a: "border-amber-400/40 bg-amber-400/[0.07]", r: "border-red-400/50 bg-red-500/[0.09]", off: "border-white/10 bg-white/[0.02] opacity-60", sleep: "border-indigo-400/40 bg-indigo-400/[0.07]" }[tone];
  const dot = { g: "bg-emerald-400", a: "bg-amber-400", r: "bg-red-400", off: "bg-white/25", sleep: "bg-indigo-400" }[tone];
  const glow = r ? (r.state === "ready" ? "glow-g" : r.state === "fixable" ? "glow-a" : "glow-r") : "";
  const live = !pc.is_demo;
  return (
    <motion.button layout onClick={onClick} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
      className={cn("group relative aspect-[4/3] rounded-2xl border p-2.5 text-left transition-colors", ring, glow, active && "ring-2 ring-cyan-300", live && "border-cyan-300/60")}>
      {busy && <div className="pointer-events-none absolute inset-0 overflow-hidden"><div className="scanline h-1/2 w-full bg-gradient-to-b from-transparent via-cyan-300/20 to-transparent" /></div>}
      <div className="flex items-center gap-1.5">
        <span className={cn("h-2 w-2 rounded-full", dot, tone === "g" && "live-dot text-emerald-400")} />
        <span className="font-mono text-sm font-semibold text-white">{pc.label}</span>
        {live && <span className="ml-auto rounded bg-cyan-400/15 px-1 text-[9px] font-bold text-cyan-300">LIVE</span>}
      </div>
      <div className="mt-1 flex justify-center"><Monitor className={cn("h-7 w-7 sm:h-9 sm:w-9", tone === "off" ? "text-white/20" : tone === "r" ? "text-red-300/80" : tone === "sleep" ? "text-indigo-300/70" : "text-white/55")} strokeWidth={1.3} /></div>
      <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between font-mono text-[11px] text-white/70">
        {tone === "off" || tone === "r" ? <span>{pc.status === "broken" ? "эвдэрсэн" : "offline"}</span> : tone === "sleep" ? <span>sleep</span> : <><span>CPU {Math.round(pc.cpu_pct || 0)}%</span><span>{Math.round(pc.disk_free_gb || 0)}GB</span></>}
      </div>
      <div className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 hidden w-56 -translate-x-1/2 rounded-xl border border-white/10 bg-[#0b0f1a]/95 p-2.5 text-[11px] shadow-2xl group-hover:block">
        <div className="font-mono text-white/80">{pc.hostname}</div>
        <div className="mt-1 grid grid-cols-2 gap-x-2 font-mono text-white/55"><span>CPU {Math.round(pc.cpu_pct || 0)}%</span><span>RAM {Math.round(pc.ram_pct || 0)}%</span><span>Диск {Math.round(pc.disk_free_gb || 0)}GB</span><span>Ping {pc.latency_ms ? Math.round(pc.latency_ms) + "ms" : "–"}</span></div>
        <div className="mt-1.5 flex flex-wrap gap-1">{Object.entries(pc.tools || {}).slice(0, 8).map(([k, v]) => <span key={k} className="rounded bg-white/5 px-1 font-mono text-[9px] text-emerald-200/80">{k} {String(v).split(".").slice(0, 2).join(".")}</span>)}</div>
        {r && r.problems.length > 0 && <div className="mt-1.5 text-amber-200/90">{r.problems.map((p) => p.text).join(" · ")}</div>}
      </div>
      {r && <div className={cn("absolute right-1.5 top-7 grid h-5 w-5 place-items-center rounded-full text-black", r.state === "ready" ? "bg-emerald-400" : r.state === "fixable" ? "bg-amber-400" : r.state === "offline" ? "bg-white/40" : "bg-red-400")}>
        {r.state === "ready" ? <Check className="h-3 w-3" /> : r.state === "fixable" ? <Wrench className="h-3 w-3" /> : <X className="h-3 w-3" />}</div>}
    </motion.button>
  );
}

function AiPanel({ roomId, rd, setRd, commands }: { roomId: string; rd: Readiness | null; setRd: (r: Readiness | null) => void; commands: Command[] }) {
  const [q, setQ] = useState("4C SWM231-д бэлэн үү? Node 20+, Expo хэрэгтэй");
  const [loading, setLoading] = useState(false);
  const [fixing, setFixing] = useState<{ ids: Set<string>; at: number } | null>(null);
  const [err, setErr] = useState("");
  const run = async (body: object) => {
    setLoading(true); setErr("");
    try { const r = await fetch("/api/readiness", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ room: roomId, ...body }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setRd(d); }
    catch (e) { setErr(String(e)); } finally { setLoading(false); }
  };
  const plan = useMemo(() => (rd?.results || []).flatMap((r) => r.state === "blocked" && r.problems.some((p) => p.hard && !p.action) && !r.problems.some((p) => p.action) ? [] :
    [...new Set(r.problems.filter((p) => p.action).map((p) => p.action!))].map((action) => ({ pc_id: r.pc_id, action }))), [rd]);
  const fix = async () => {
    const pin = await ensurePin(); if (!pin) return;
    const before = Date.now();
    const r = await fetch("/api/fix", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-pin": pin }, body: JSON.stringify({ items: plan, by: "AI · Бэлэн байдлын шалгалт" }) });
    if (!r.ok) { localStorage.removeItem("roomos_pin"); setErr("PIN буруу эсвэл алдаа"); return; }
    setFixing({ ids: new Set(plan.map((p) => p.pc_id)), at: before - 2000 });
  };
  const fixCmds = fixing ? commands.filter((c) => fixing.ids.has(c.pc_id) && new Date(c.created_at).getTime() >= fixing.at && c.action !== "sleep") : [];
  const done = fixCmds.filter((c) => c.status === "done" || c.status === "failed").length;
  const lastQuery = useRef<object>({});
  useEffect(() => {
    if (fixing && fixCmds.length > 0 && done === fixCmds.length) { const t = setTimeout(() => { setFixing(null); run(lastQuery.current); }, 1200); return () => clearTimeout(t); }
  }, [done, fixCmds.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (body: object) => { lastQuery.current = body; run(body); };

  return (
    <div className="glass flex flex-col rounded-3xl p-5">
      <div className="flex items-center gap-2"><div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-cyan-400"><Bot className="h-4 w-4 text-white" /></div>
        <div><h2 className="font-semibold tracking-tight">AI бэлэн байдлын шалгалт</h2><p className="text-[11px] text-white/45">Gemini · function calling → rules engine</p></div></div>
      <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-3 focus-within:border-cyan-300/50">
        <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={2} className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-white/30" placeholder="Жишээ: Маргааш DBM433-д Java 17, Python хэрэгтэй. Бэлэн үү?" />
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {Object.keys(PRESETS).map((k) => <button key={k} onClick={() => go({ preset: k })} className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-white/70 hover:border-cyan-300/50 hover:text-white">{k}</button>)}
          <button disabled={loading || !q.trim()} onClick={() => go({ query: q })} className="ml-auto flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}Шалгах</button>
        </div>
      </div>
      {err && <p className="mt-2 text-xs text-red-300">{err}</p>}
      <AnimatePresence mode="wait">
        {loading && <motion.div key="l" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-4 space-y-2 text-sm text-white/60">
          {["Хүсэлтийг шаардлага болгон хөрвүүлж байна…", "25 компьютерийн live өгөгдлийг уншиж байна…", "Дүрмийн хөдөлгүүрээр үнэлж байна…"].map((t, i) => (
            <motion.div key={t} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.5 }} className="flex items-center gap-2"><Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />{t}</motion.div>))}
        </motion.div>}
        {!loading && rd && <motion.div key="r" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 flex flex-col gap-3">
          <div className="flex items-center gap-4">
            <Ring v={rd.score} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{rd.requirements.title}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {rd.requirements.tools.map((t) => <span key={t.key} className="rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/70">{TOOL_LABELS[t.key] || t.key}{t.min ? ` ≥${t.min}` : ""}</span>)}
                {rd.requirements.min_disk_free_gb ? <span className="rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/70">диск ≥{rd.requirements.min_disk_free_gb}GB</span> : null}
                {rd.requirements.min_ram_gb ? <span className="rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/70">RAM ≥{rd.requirements.min_ram_gb}GB</span> : null}
              </div>
              <div className="mt-1 text-[10px] text-white/35">{rd.ai ? `Gemini задлан шинжилсэн${rd.model ? " · " + rd.model : ""}` : (rd.model ? rd.model : "Бэлэн профайл")} · {(rd.ms / 1000).toFixed(1)} сек</div>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            {([["ready", "Бэлэн", "text-emerald-300"], ["fixable", "Засагдана", "text-amber-300"], ["blocked", "Гар засвар", "text-red-300"], ["offline", "Холболтгүй", "text-white/50"]] as const).map(([k, t, c]) => (
              <div key={k} className="rounded-xl bg-white/[0.03] py-2"><div className={cn("text-xl font-semibold tabular-nums", c)}>{rd.counts[k]}</div><div className="text-[10px] text-white/45">{t}</div></div>))}
          </div>
          <p className="text-sm leading-relaxed text-white/75">{rd.summary}</p>
          {plan.length > 0 && !fixing && <button onClick={fix} className="flex items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-sm font-bold text-black shadow-lg shadow-amber-500/20 hover:bg-amber-300">
            <Wrench className="h-4 w-4" />Бүгдийг автоматаар засах · {new Set(plan.map((p) => p.pc_id)).size} PC, {plan.length} үйлдэл</button>}
          {fixing && <div className="rounded-xl border border-amber-300/30 bg-amber-300/5 p-3 text-sm">
            <div className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin text-amber-300" />Агентууд засаж байна… {done}/{fixCmds.length || plan.length}</div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><motion.div className="h-full bg-amber-300" animate={{ width: `${fixCmds.length ? (done / fixCmds.length) * 100 : 5}%` }} /></div></div>}
          <div className="scroll-thin max-h-64 space-y-1.5 overflow-auto pr-1">
            {rd.results.filter((r) => r.state !== "ready").map((r) => (
              <div key={r.pc_id} className="flex items-start gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-xs">
                <span className={cn("mt-0.5 h-2 w-2 shrink-0 rounded-full", r.state === "fixable" ? "bg-amber-400" : r.state === "offline" ? "bg-white/30" : "bg-red-400")} />
                <span className="w-12 shrink-0 font-mono font-semibold">{r.label}</span>
                <span className="flex-1 text-white/65">{r.problems.map((p) => p.text).join(" · ")}</span>
                {!r.is_demo && <span className="rounded bg-cyan-400/15 px-1 text-[9px] font-bold text-cyan-300">LIVE</span>}
              </div>))}
          </div>
        </motion.div>}
      </AnimatePresence>
    </div>
  );
}

function Ring({ v }: { v: number }) {
  const c = 2 * Math.PI * 28; const col = v >= 80 ? "#34d399" : v >= 50 ? "#fbbf24" : "#f87171";
  return (<div className="relative h-20 w-20 shrink-0"><svg viewBox="0 0 64 64" className="h-full w-full -rotate-90"><circle cx="32" cy="32" r="28" stroke="rgba(255,255,255,.08)" strokeWidth="6" fill="none" />
    <motion.circle cx="32" cy="32" r="28" stroke={col} strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - v / 100) }} transition={{ duration: 1.1, ease: "easeOut" }} /></svg>
    <div className="absolute inset-0 grid place-items-center text-lg font-bold tabular-nums">{v}%</div></div>);
}

function Energy({ idle }: { idle: PC[] }) {
  const [w, setW] = useState(150); const [tariff, setTariff] = useState(300); const [hours, setHours] = useState(6);
  const [acc, setAcc] = useState(0); const [busy, setBusy] = useState(false);
  const perHour = (idle.length * w) / 1000 * tariff;
  useEffect(() => { const t = setInterval(() => setAcc((a) => a + perHour / 3600), 1000); return () => clearInterval(t); }, [perHour]);
  const yearKwh = (idle.length * w / 1000) * hours * 250; const year = yearKwh * tariff;
  const sleepAll = async () => {
    const pin = await ensurePin(); if (!pin) return; setBusy(true);
    await fetch("/api/fix", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-pin": pin }, body: JSON.stringify({ items: idle.map((p) => ({ pc_id: p.id, action: "sleep" })), by: "Эрчим хүч" }) });
    setTimeout(() => setBusy(false), 3000);
  };
  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex items-center gap-2"><Zap className="h-4 w-4 text-amber-300" /><h3 className="font-semibold">Эрчим хүчний хэмнэлт</h3><span className="ml-auto text-[10px] text-white/40">тооцоолсон дүн</span></div>
      <div className="mt-3 flex items-end gap-3"><div className="font-mono text-4xl font-semibold tabular-nums text-amber-300">{acc.toFixed(1)}₮</div><div className="pb-1 text-xs text-white/45">энэ хуудсыг нээснээс хойш дэмий зарцуулсан (тооцоолсон дүн)</div></div>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-xl bg-white/[0.03] py-2"><div className="text-lg font-semibold">{idle.length}</div><div className="text-white/45">хоосон асаалттай</div></div>
        <div className="rounded-xl bg-white/[0.03] py-2"><div className="text-lg font-semibold">{fmt(perHour)}₮</div><div className="text-white/45">цагт</div></div>
        <div className="rounded-xl bg-white/[0.03] py-2"><div className="text-lg font-semibold">{fmt(year / 1000)}k₮</div><div className="text-white/45">жилд ({fmt(yearKwh)} кВт·ц)</div></div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] text-white/50">
        <label>Ватт/PC<input type="number" value={w} onChange={(e) => setW(+e.target.value || 0)} className="mt-0.5 w-full rounded-lg bg-white/5 px-2 py-1 text-white" /></label>
        <label>₮/кВт·ц<input type="number" value={tariff} onChange={(e) => setTariff(+e.target.value || 0)} className="mt-0.5 w-full rounded-lg bg-white/5 px-2 py-1 text-white" /></label>
        <label>Цаг/өдөр<input type="number" value={hours} onChange={(e) => setHours(+e.target.value || 0)} className="mt-0.5 w-full rounded-lg bg-white/5 px-2 py-1 text-white" /></label>
      </div>
      <button disabled={!idle.length || busy} onClick={sleepAll} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-300/30 bg-indigo-400/10 py-2.5 text-sm font-semibold text-indigo-200 hover:bg-indigo-400/20 disabled:opacity-40">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}{idle.length ? `Хоосон ${idle.length} компьютерийг унтраах` : "Хоосон асаалттай компьютер алга"}</button>
      <p className="mt-2 text-[10px] leading-snug text-white/35">Humboldt State (2017): лабын цахилгааны 56% нь ашиглагдаагүй асаалттай PC-д үрэгдэж, 30 минутын автомат унтраалгаар 45% хэмнэсэн. Ватт, тарифыг гараар тохируулна. Бодит агент дээр sleep нь --allow-power тугтай үед л ажиллана.</p>
    </div>
  );
}

const CAT_ICON: Record<string, React.ReactNode> = { проектор: <Projector className="h-3.5 w-3.5" />, интернэт: <Wifi className="h-3.5 w-3.5" />, компьютер: <Monitor className="h-3.5 w-3.5" />, цахилгаан: <Zap className="h-3.5 w-3.5" />, "програм хангамж": <Cpu className="h-3.5 w-3.5" /> };
const SEV = (s: string) => (s === "яаралтай" ? "bg-red-500 text-white" : s === "өндөр" ? "bg-red-400/20 text-red-300" : s === "дунд" ? "bg-amber-400/15 text-amber-300" : "bg-white/10 text-white/60");

function Tickets({ issues, onChange }: { issues: Issue[]; onChange: (i: Issue) => void }) {
  const [qr, setQr] = useState("");
  useEffect(() => { QRCode.toDataURL(`${location.origin}/report`, { margin: 1, width: 220, color: { dark: "#05070d", light: "#ffffff" } }).then(setQr); }, []);
  const move = async (i: Issue, status: Issue["status"]) => {
    onChange({ ...i, status });
    await fetch(`/api/issues/${i.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
  };
  const cols: [Issue["status"], string, string][] = [["new", "Шинэ", "bg-red-400"], ["progress", "Хийгдэж байна", "bg-amber-400"], ["done", "Шийдэгдсэн", "bg-emerald-400"]];
  return (
    <div className="glass rounded-3xl p-5">
      <div className="mb-4 flex items-center gap-3">
        <Camera className="h-4 w-4 text-cyan-300" /><div><h3 className="font-semibold">Асуудлын тасалбар · AI зураг ангилалт</h3><p className="text-xs text-white/45">Оюутан QR уншуулж зураг авахад Gemini Vision ангилж, хариуцагчид шууд оноодог</p></div>
        {qr && <a href="/report" target="_blank" className="ml-auto flex items-center gap-2 rounded-xl bg-white p-1.5 pr-3 text-xs font-semibold text-black"><img src={qr} alt="QR" className="h-14 w-14" />Утсаар<br />мэдээлэх</a>}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {cols.map(([st, t, c]) => {
          const list = issues.filter((i) => i.status === st);
          return (
            <div key={st} className="rounded-2xl bg-black/20 p-2.5">
              <div className="mb-2 flex items-center gap-2 px-1 text-xs font-semibold text-white/70"><span className={cn("h-2 w-2 rounded-full", c)} />{t}<span className="ml-auto text-white/35">{list.length}</span></div>
              <div className="scroll-thin max-h-[440px] space-y-2 overflow-auto pr-0.5">
                {list.length === 0 && <div className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-xs text-white/35">Тасалбар алга</div>}
                <AnimatePresence initial={false}>
                  {list.map((i) => (
                    <motion.div key={i.id} layout initial={{ opacity: 0, scale: 0.95, y: -8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl border border-white/8 bg-white/[0.04] p-2.5">
                      {i.photo && <img src={i.photo} alt="" className="mb-2 h-28 w-full rounded-lg object-cover" />}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-semibold", SEV(i.severity))}>{i.severity}</span>
                        <span className="flex items-center gap-1 rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] text-white/70">{CAT_ICON[i.category]}{i.category}</span>
                        {i.pc_id && <span className="rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/60">{i.pc_id}</span>}
                        {i.source === "photo" && <span className="rounded-md bg-violet-400/15 px-1.5 py-0.5 text-[10px] text-violet-300">AI</span>}
                      </div>
                      <div className="mt-1.5 text-sm font-medium leading-snug">{i.title}</div>
                      {i.suggested_fix && <div className="mt-1 text-[11px] leading-snug text-white/50">→ {i.suggested_fix}</div>}
                      <div className="mt-2 flex items-center gap-2 text-[10px] text-white/35"><span>{i.responsible}</span><span>· {ago(i.created_at)}</span>
                        {st !== "done" && <button onClick={() => move(i, st === "new" ? "progress" : "done")} className="ml-auto flex items-center gap-0.5 rounded-md bg-white/10 px-1.5 py-0.5 text-white/80 hover:bg-white/20">{st === "new" ? "Эхлэх" : "Шийдсэн"}<ChevronRight className="h-3 w-3" /></button>}
                      </div>
                    </motion.div>))}
                </AnimatePresence>
              </div>
            </div>);
        })}
      </div>
    </div>
  );
}

function Feed({ commands, pcs }: { commands: Command[]; pcs: PC[] }) {
  const label = (id: string) => pcs.find((p) => p.id === id)?.label || id;
  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex items-center gap-2"><Activity className="h-4 w-4 text-cyan-300" /><h3 className="font-semibold">Агентын үйлдлийн лог</h3></div>
      <div className="scroll-thin mt-3 max-h-72 space-y-1.5 overflow-auto pr-1 font-mono text-[11px]">
        {commands.length === 0 && <div className="text-white/35">Одоогоор үйлдэл алга</div>}
        <AnimatePresence initial={false}>
          {commands.slice(0, 40).map((c) => (
            <motion.div key={c.id} layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2 rounded-lg bg-white/[0.03] px-2 py-1.5">
              <span className="shrink-0">{c.status === "done" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : c.status === "failed" ? <X className="h-3.5 w-3.5 text-red-400" /> : <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />}</span>
              <span className="w-11 shrink-0 text-white/70">{label(c.pc_id)}</span>
              <span className="min-w-0 flex-1 text-white/55"><span className="text-white/80">{c.label || c.action}</span>{c.output ? <span className="block truncate text-white/40">{c.output}</span> : null}</span>
              <span className="shrink-0 text-white/30">{new Date(c.created_at).toTimeString().slice(0, 8)}</span>
            </motion.div>))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Drawer({ pc, now, rd, issues, commands, onClose }: { pc: PC; now: number; rd?: Readiness["results"][number]; issues: Issue[]; commands: Command[]; onClose: () => void }) {
  const live = isLive(pc, now);
  const act = async (action: string) => {
    const pin = await ensurePin(); if (!pin) return;
    await fetch("/api/fix", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-pin": pin }, body: JSON.stringify({ items: [{ pc_id: pc.id, action }], by: "Багш" }) });
  };
  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
      <motion.aside initial={{ x: 480 }} animate={{ x: 0 }} exit={{ x: 480 }} transition={{ type: "spring", damping: 28, stiffness: 260 }} className="scroll-thin fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-auto border-l border-white/10 bg-[#0a0d16] p-5">
        <div className="flex items-start gap-3">
          <div className={cn("grid h-12 w-12 place-items-center rounded-2xl", live ? "bg-emerald-400/15 text-emerald-300" : "bg-white/5 text-white/40")}><Monitor className="h-6 w-6" /></div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2"><h3 className="text-xl font-semibold">{pc.label}</h3>{!pc.is_demo ? <span className="rounded bg-cyan-400/15 px-1.5 text-[10px] font-bold text-cyan-300">LIVE АГЕНТ</span> : <span className="rounded bg-white/10 px-1.5 text-[10px] text-white/50">ДЕМО</span>}</div>
            <div className="truncate text-xs text-white/45">{pc.hostname} · {pc.os}</div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <Stat icon={live ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />} k="Төлөв" v={pc.status === "broken" ? "Эвдэрсэн" : live ? (pc.power === "sleep" ? "Sleep" : "Онлайн") : "Холболтгүй"} />
          <Stat icon={<RefreshCw className="h-3.5 w-3.5" />} k="Сүүлд" v={ago(pc.last_seen)} />
          <Stat icon={<Cpu className="h-3.5 w-3.5" />} k="CPU" v={`${Math.round(pc.cpu_pct || 0)}%`} bar={pc.cpu_pct || 0} />
          <Stat icon={<BatteryCharging className="h-3.5 w-3.5" />} k={`RAM ${pc.ram_gb ? Math.round(pc.ram_gb) + "GB" : ""}`} v={`${Math.round(pc.ram_pct || 0)}%`} bar={pc.ram_pct || 0} />
          <Stat icon={<HardDrive className="h-3.5 w-3.5" />} k="Диск сул" v={`${(pc.disk_free_gb ?? 0).toFixed(1)} GB`} />
          <Stat icon={<Wifi className="h-3.5 w-3.5" />} k="Ping" v={pc.latency_ms ? `${Math.round(pc.latency_ms)} ms` : "–"} />
          <Stat icon={<MoonStar className="h-3.5 w-3.5" />} k="Хоосон" v={pc.idle_sec != null ? `${Math.round(pc.idle_sec / 60)} мин` : "–"} />
          <Stat icon={<Cpu className="h-3.5 w-3.5" />} k="Процессор" v={pc.cpu_model?.replace(/\(R\)|\(TM\)|CPU/g, "").slice(0, 22) || "–"} />
        </div>
        {rd && rd.problems.length > 0 && <div className="mt-4 rounded-xl border border-amber-300/25 bg-amber-300/5 p-3 text-xs"><div className="mb-1 font-semibold text-amber-200">AI шалгалтын дүн</div>{rd.problems.map((p) => <div key={p.text} className="text-white/70">• {p.text}</div>)}</div>}
        <h4 className="mt-5 text-xs font-semibold uppercase tracking-wider text-white/40">Суулгасан хэрэгсэл</h4>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {Object.keys(TOOL_LABELS).map((k) => (<div key={k} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-xs"><span className="text-white/60">{TOOL_LABELS[k]}</span>
            {pc.tools?.[k] ? <span className="font-mono text-emerald-300">{pc.tools[k]}</span> : <span className="text-red-300/70">—</span>}</div>))}
        </div>
        <h4 className="mt-5 text-xs font-semibold uppercase tracking-wider text-white/40">Зөвшөөрөгдсөн үйлдэл</h4>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {Object.entries(ACTIONS).map(([k, a]) => <button key={k} onClick={() => act(k)} className="rounded-lg border border-white/10 px-2.5 py-2 text-left text-xs hover:border-cyan-300/40 hover:bg-white/5"><div className="font-medium">{a.label}</div><div className="truncate text-[10px] text-white/40">{a.desc}</div></button>)}
        </div>
        {commands.length > 0 && <><h4 className="mt-5 text-xs font-semibold uppercase tracking-wider text-white/40">Үйлдлийн түүх</h4>
          <div className="mt-2 space-y-1">{commands.slice(0, 8).map((c) => <div key={c.id} className="rounded-lg bg-white/[0.03] px-2.5 py-1.5 font-mono text-[11px]"><span className={c.status === "done" ? "text-emerald-300" : c.status === "failed" ? "text-red-300" : "text-amber-300"}>{c.status}</span> {c.label}<div className="text-white/40">{c.output}</div></div>)}</div></>}
        {issues.length > 0 && <><h4 className="mt-5 text-xs font-semibold uppercase tracking-wider text-white/40">Холбоотой тасалбар</h4>
          <div className="mt-2 space-y-1">{issues.map((i) => <div key={i.id} className="rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-xs"><span className={cn("mr-1 rounded px-1 text-[10px]", SEV(i.severity))}>{i.severity}</span>{i.title}</div>)}</div></>}
      </motion.aside>
    </>
  );
}
const Stat = ({ icon, k, v, bar }: { icon: React.ReactNode; k: string; v: string; bar?: number }) => (
  <div className="rounded-xl bg-white/[0.03] p-2.5"><div className="flex items-center gap-1.5 text-white/45">{icon}{k}</div><div className="mt-0.5 truncate font-mono text-sm text-white/90">{v}</div>
    {bar != null && <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-cyan-300" style={{ width: `${Math.min(100, bar)}%` }} /></div>}</div>);
