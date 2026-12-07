"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import QRCode from "qrcode";
import {
  Activity, Camera, CheckCircle2, ChevronRight, Cpu, HardDrive, Loader2,
  Monitor, MoonStar, Power, RefreshCw, Sparkles, Wifi, WifiOff, Wrench, X, Zap,
} from "lucide-react";
import type { Command, Issue, PC, Readiness, Room, Slot } from "@/lib/types";
import { ACTIONS, PRESETS, TOOL_LABELS } from "@/lib/catalog";
import { ago, cn, ensurePin, fmt, supa } from "@/lib/client";
import { bySeat, isFresh, isLive, isSeededIssue } from "@/lib/presence";

const IDLE_MIN = 15 * 60;

type State = { room: Room | null; pcs: PC[]; issues: Issue[]; commands: Command[]; schedule: Slot[] };

function useClock() {
  const [n, setN] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setN(Date.now()), 1000); return () => clearInterval(t); }, []);
  return n;
}

export default function Dashboard({ roomId }: { roomId: string }) {
  const [s, setS] = useState<State>({ room: null, pcs: [], issues: [], commands: [], schedule: [] });
  const [sel, setSel] = useState<string | null>(null);
  const [rd, setRd] = useState<Readiness | null>(null);
  const [rt, setRt] = useState<"connecting" | "live" | "off">("connecting");
  const [boot, setBoot] = useState(true);
  const [loadErr, setLoadErr] = useState("");
  const [showStale, setShowStale] = useState(false);
  const [staleNote, setStaleNote] = useState("");
  const now = useClock();

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/state?room=${roomId}`, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      setS(await r.json());
      setLoadErr("");
    } catch {
      setLoadErr("Самбарын өгөгдөл ачааллахад алдаа гарлаа. Сүлжээг шалгаад автоматаар дахин оролдож байна…");
    } finally { setBoot(false); }
  }, [roomId]);

  useEffect(() => {
    load();
    const sb = supa();
    const ch = sb.channel("room-" + roomId)
      .on("postgres_changes", { event: "*", schema: "public", table: "pcs" }, (p) => {
        if (p.eventType === "DELETE") {
          const id = (p.old as { id?: string }).id;
          if (id) setS((st) => ({ ...st, pcs: st.pcs.filter((x) => x.id !== id) }));
          return;
        }
        const row = p.new as PC;
        if (!row?.id || row.room_id !== roomId || row.is_demo) {
          if (row?.id) setS((st) => ({ ...st, pcs: st.pcs.filter((x) => x.id !== row.id) }));
          return;
        }
        setS((st) => ({
          ...st,
          pcs: st.pcs.some((x) => x.id === row.id)
            ? st.pcs.map((x) => (x.id === row.id ? { ...x, ...row } : x))
            : [...st.pcs, row].sort(bySeat),
        }));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "issues" }, (p) => {
        if (p.eventType === "DELETE") {
          const id = (p.old as { id?: string }).id;
          if (id) setS((st) => ({ ...st, issues: st.issues.filter((x) => x.id !== id) }));
          return;
        }
        const row = p.new as Issue;
        if (!row?.id || isSeededIssue(row.title)) {
          if (row?.id) setS((st) => ({ ...st, issues: st.issues.filter((x) => x.id !== row.id) }));
          return;
        }
        setS((st) => ({ ...st, issues: st.issues.some((x) => x.id === row.id) ? st.issues.map((x) => (x.id === row.id ? row : x)) : [row, ...st.issues] }));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "commands" }, (p) => {
        const row = p.new as Command;
        if (!row?.id) return;
        setS((st) => ({ ...st, commands: st.commands.some((x) => x.id === row.id) ? st.commands.map((x) => (x.id === row.id ? row : x)) : [row, ...st.commands].slice(0, 120) }));
      })
      .subscribe((status) => setRt(status === "SUBSCRIBED" ? "live" : status === "CLOSED" || status === "CHANNEL_ERROR" ? "off" : "connecting"));
    const poll = setInterval(load, 15000);
    return () => { sb.removeChannel(ch); clearInterval(poll); };
  }, [roomId, load]);

  const real = s.pcs.filter((p) => !p.is_demo);
  const fresh = real.filter((p) => isFresh(p, now)).sort(bySeat);
  const stale = real.filter((p) => !isFresh(p, now)).sort(bySeat);
  const known = new Set(real.map((p) => p.id));
  const issues = s.issues.filter((i) => !isSeededIssue(i.title) && (!i.pc_id || known.has(i.pc_id)));
  const commands = s.commands.filter((c) => known.has(c.pc_id));
  const live = fresh.filter((p) => isLive(p, now));
  const idle = live.filter((p) => p.power !== "sleep" && (p.idle_sec || 0) >= IDLE_MIN);
  const openIssues = issues.filter((i) => i.status !== "done");
  const selPc = real.find((p) => p.id === sel) || null;
  const rdMap = useMemo(() => new Map(rd?.results.map((r) => [r.pc_id, r]) || []), [rd]);

  const today = new Date(now);
  const wd = ((today.getDay() + 6) % 7) + 1;
  const hm = today.toTimeString().slice(0, 5);
  const todays = s.schedule.filter((x) => x.weekday === wd);
  const current = todays.find((x) => x.start_time <= hm && hm < x.end_time);
  const next = todays.find((x) => x.start_time > hm);
  const lesson = current
    ? `Одоо ${current.course_code} · ${current.end_time} хүртэл`
    : next
      ? `Дараагийн хичээл ${next.course_code} · ${next.start_time}`
      : "";

  const revealStale = async () => {
    const pin = await ensurePin();
    if (pin) { setShowStale(true); setStaleNote(""); }
  };
  const removePc = async (pc: PC) => {
    const pin = await ensurePin();
    if (!pin) return;
    if (!window.confirm(`${pc.label}-ийг самбараас хасах уу? Дараагийн холболт дээр буцаж бүртгэгдэнэ.`)) return;
    const r = await fetch("/api/admin/pc", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-pin": pin }, body: JSON.stringify({ id: pc.id }) });
    if (r.status === 401) { localStorage.removeItem("roomos_pin"); setShowStale(false); setStaleNote("PIN буруу байна."); return; }
    if (!r.ok) { const d = await r.json().catch(() => ({})); setStaleNote(d.error || "Устгаж чадсангүй"); return; }
    setS((st) => ({ ...st, pcs: st.pcs.filter((x) => x.id !== pc.id) }));
    if (sel === pc.id) setSel(null);
    setStaleNote("");
  };

  return (
    <div className="grid-bg min-h-screen">
      <header className="mx-auto flex max-w-5xl items-center gap-4 px-6 py-6">
        <Link href="/" className="font-semibold tracking-tight">Room OS</Link>
        <span className="text-white/30">/</span>
        <span className="text-white/70">{s.room?.name || roomId}</span>
        <span className={cn("ml-1 h-1.5 w-1.5 rounded-full", rt === "live" ? "bg-emerald-400" : rt === "connecting" ? "bg-amber-300" : "bg-white/30")} title={rt === "live" ? "Шууд холбогдсон" : "Дахин холбогдож байна"} />
        <div className="ml-auto font-mono text-lg tabular-nums text-white/70">{today.toTimeString().slice(0, 8)}</div>
      </header>

      <main className="mx-auto max-w-5xl space-y-16 px-6 pb-24">
        {loadErr && <div className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">{loadErr}</div>}
        {lesson && <p className="text-sm text-white/45">{lesson}</p>}

        <section className="grid gap-10 sm:grid-cols-3">
          <Num label="Холбогдсон" value={String(fresh.length)} hint="Сүүлийн 10 минут" />
          <Num label="Бэлэн" value={rd ? String(rd.counts.ready) : "—"} hint={rd ? (rd.requirements.course || "Сүүлийн шалгалт") : "Шалгалт хийгээгүй"} tone={rd ? (rd.score >= 80 ? "g" : rd.score >= 50 ? "a" : "r") : "n"} />
          <Num label="Тасалбар" value={String(openIssues.length)} hint="Шийдээгүй" tone={openIssues.length ? "a" : "n"} />
        </section>

        <section>
          <h2 className="text-lg font-semibold tracking-tight">Компьютерууд</h2>
          <p className="mt-1 text-sm text-white/45">Зөвхөн агент суулгасан компьютер харагдана. 10 минут холбогдохгүй бол нуугдана.</p>
          <div className="mt-3 flex gap-4 text-xs text-white/40">
            <Legend c="bg-emerald-400" t="Хэвийн" />
            <Legend c="bg-amber-400" t="Анхаарах" />
            <Legend c="bg-white/30" t="Холболтгүй" />
          </div>

          {boot && !real.length && <div className="py-24 text-center text-sm text-white/45"><Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin" />Ачааллаж байна…</div>}

          {!boot && !loadErr && fresh.length === 0 && (
            <div className="flex flex-col items-center px-4 py-24 text-center">
              <p className="max-w-md text-3xl font-medium tracking-tight text-white sm:text-4xl">Одоогоор холбогдсон компьютер алга</p>
              <p className="mt-4 max-w-sm text-base text-white/50">Компьютер дээр агент суулгамагц энд өөрөө гарч ирнэ.</p>
              <Link href="/agent" className="mt-8 rounded-full bg-white px-6 py-3 text-sm font-semibold text-black">Агент суулгах</Link>
            </div>
          )}

          {fresh.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-4">
              {fresh.map((pc) => (
                <Tile key={pc.id} pc={pc} now={now} r={rdMap.get(pc.id)} busy={commands.some((c) => c.pc_id === pc.id && (c.status === "queued" || c.status === "running"))} onClick={() => setSel(pc.id)} active={sel === pc.id} />
              ))}
            </div>
          )}

          {stale.length > 0 && !showStale && (
            <button type="button" onClick={revealStale} className="mt-8 text-xs text-white/35 underline-offset-4 hover:text-white/60 hover:underline">Хуучин холболт ({stale.length})</button>
          )}
          {showStale && stale.length > 0 && (
            <div className="mt-10">
              <p className="text-sm text-white/40">10 минутаас өмнө холбогдсон. Хассан компьютер дараагийн холболтоор буцаж ирнэ.</p>
              {staleNote && <p className="mt-2 text-xs text-amber-200/90">{staleNote}</p>}
              <div className="mt-4 flex flex-wrap gap-4">
                {stale.map((pc) => (
                  <Tile key={pc.id} pc={pc} now={now} onClick={() => setSel(pc.id)} active={sel === pc.id} onRemove={() => removePc(pc)} />
                ))}
              </div>
            </div>
          )}
        </section>

        <AiPanel roomId={roomId} rd={rd} setRd={setRd} commands={commands} />
        <Tickets issues={issues} onChange={(i) => setS((st) => ({ ...st, issues: st.issues.map((x) => (x.id === i.id ? i : x)) }))} />
        <div className="grid gap-16 md:grid-cols-2">
          <Energy idle={idle} />
          <Feed commands={commands} pcs={real} />
        </div>
      </main>

      <AnimatePresence>{selPc && <Drawer pc={selPc} now={now} rd={rdMap.get(selPc.id)} issues={issues.filter((i) => i.pc_id === selPc.id)} commands={commands.filter((c) => c.pc_id === selPc.id)} onClose={() => setSel(null)} />}</AnimatePresence>
    </div>
  );
}

function Num({ label, value, hint, tone = "n" }: { label: string; value: string; hint: string; tone?: "g" | "a" | "r" | "n" }) {
  const c = { g: "text-emerald-300", a: "text-amber-300", r: "text-red-300", n: "text-white" }[tone];
  return (
    <div>
      <div className="text-sm text-white/45">{label}</div>
      <div className={cn("mt-2 text-5xl font-semibold tabular-nums tracking-tight", c)}>{value}</div>
      <p className="mt-2 text-sm text-white/40">{hint}</p>
    </div>
  );
}

function Legend({ c, t }: { c: string; t: string }) {
  return <span className="flex items-center gap-1.5"><span className={cn("h-1.5 w-1.5 rounded-full", c)} />{t}</span>;
}

function pcTone(pc: PC, now: number) {
  if (pc.status === "broken") return "r";
  if (!isLive(pc, now)) return "off";
  if (pc.status === "repair") return "a";
  if (pc.power === "sleep") return "a";
  if ((pc.disk_free_gb ?? 99) < 10 || (pc.cpu_pct || 0) > 90 || pc.internet === false) return "a";
  return "g";
}

function Tile({ pc, now, r, busy, onClick, active, onRemove }: { pc: PC; now: number; r?: Readiness["results"][number]; busy?: boolean; onClick: () => void; active: boolean; onRemove?: () => void }) {
  const base = pcTone(pc, now);
  const tone = r && base !== "off" && base !== "r" ? (r.state === "ready" ? "g" : r.state === "fixable" ? "a" : r.state === "offline" ? "off" : "r") : base;
  const ring = { g: "border-emerald-400/25", a: "border-amber-400/30", r: "border-red-400/40", off: "border-white/10" }[tone];
  const dot = { g: "bg-emerald-400", a: "bg-amber-400", r: "bg-red-400", off: "bg-white/25" }[tone];
  return (
    <div className={cn("relative h-36 w-40 rounded-2xl border bg-white/[0.02]", ring, active && "ring-1 ring-white/50", onRemove && "opacity-60")}>
      {onRemove && <button type="button" onClick={onRemove} className="absolute right-2 top-2 z-10 rounded-md px-1.5 py-0.5 text-[10px] text-white/50 hover:bg-white/10 hover:text-white">Хасах</button>}
      <button type="button" onClick={onClick} className="flex h-full w-full flex-col p-3 text-left">
        <span className="flex items-center gap-2">
          <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />
          <span className="font-medium">{pc.label}</span>
          {busy && <Loader2 className="ml-auto h-3 w-3 animate-spin text-white/40" />}
        </span>
        <Monitor className={cn("mx-auto mt-3 h-8 w-8", tone === "off" ? "text-white/20" : "text-white/55")} strokeWidth={1.25} />
        <span className="mt-auto font-mono text-[11px] text-white/45">
          {tone === "off" || tone === "r" ? (pc.status === "broken" ? "эвдэрсэн" : "холболтгүй") : pc.power === "sleep" ? "унтраалттай" : `CPU ${Math.round(pc.cpu_pct || 0)}%`}
        </span>
      </button>
    </div>
  );
}

function AiPanel({ roomId, rd, setRd, commands }: { roomId: string; rd: Readiness | null; setRd: (r: Readiness | null) => void; commands: Command[] }) {
  const [q, setQ] = useState("4C SWM231-д бэлэн үү? Node 20+, Expo хэрэгтэй");
  const [loading, setLoading] = useState(false);
  const [fixing, setFixing] = useState<{ ids: Set<string>; at: number } | null>(null);
  const [err, setErr] = useState("");
  const run = async (body: object) => {
    setLoading(true); setErr("");
    try {
      const r = await fetch("/api/readiness", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ room: roomId, ...body }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setRd(d);
    } catch (e) { setErr(String(e)); } finally { setLoading(false); }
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
  }, [done, fixCmds.length]);
  const go = (body: object) => { lastQuery.current = body; run(body); };

  return (
    <section>
      <h2 className="text-lg font-semibold tracking-tight">Бэлэн байдлын шалгалт</h2>
      <p className="mt-1 text-sm text-white/45">Хичээл эсвэл хэрэгтэй програмаа бичээд шалгана. Засах үед админ PIN асууна.</p>
      <div className="mt-6 max-w-xl">
        <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={2} className="w-full resize-none rounded-2xl border border-white/10 bg-transparent px-4 py-3 text-sm outline-none placeholder:text-white/30 focus:border-white/25" placeholder="Жишээ: Маргааш DBM433-д Java 17, Python хэрэгтэй. Бэлэн үү?" />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {Object.keys(PRESETS).map((k) => <button key={k} type="button" onClick={() => go({ preset: k })} className="rounded-full px-2.5 py-1 text-xs text-white/50 hover:bg-white/5 hover:text-white">{k}</button>)}
          <button type="button" disabled={loading || !q.trim()} onClick={() => go({ query: q })} className="ml-auto flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black disabled:opacity-40">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}Шалгах
          </button>
        </div>
      </div>
      {err && <p className="mt-3 text-sm text-red-300">{err}</p>}
      <AnimatePresence mode="wait">
        {loading && <motion.div key="l" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-6 space-y-2 text-sm text-white/50">
          {["Хүсэлтийг шаардлага болгон хөрвүүлж байна…", "Холбогдсон компьютеруудыг уншиж байна…", "Дүрмээр үнэлж байна…"].map((t, i) => (
            <motion.div key={t} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.35 }} className="flex items-center gap-2"><Loader2 className="h-3.5 w-3.5 animate-spin" />{t}</motion.div>))}
        </motion.div>}
        {!loading && rd && <motion.div key="r" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-8 max-w-xl space-y-4">
          <div className="flex items-center gap-4">
            <Ring v={rd.score} />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{rd.requirements.title}</div>
              <div className="mt-1 text-sm text-white/45">{rd.counts.ready}/{rd.counts.total} бэлэн · {rd.counts.fixable} засагдана · {rd.counts.blocked} гараар · {rd.counts.offline} холболтгүй</div>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-white/70">{rd.summary}</p>
          {plan.length > 0 && !fixing && <button type="button" onClick={fix} className="flex items-center gap-2 rounded-full bg-amber-300 px-4 py-2.5 text-sm font-semibold text-black">
            <Wrench className="h-4 w-4" />Дутууг засах · {new Set(plan.map((p) => p.pc_id)).size} компьютер
          </button>}
          {fixing && <div className="text-sm text-white/60"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Засаж байна… {done}/{fixCmds.length || plan.length}</div>}
          <div className="space-y-1.5">
            {rd.results.filter((r) => r.state !== "ready").map((r) => (
              <div key={r.pc_id} className="flex items-start gap-2 text-sm">
                <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", r.state === "fixable" ? "bg-amber-400" : r.state === "offline" ? "bg-white/30" : "bg-red-400")} />
                <span className="w-14 shrink-0 font-medium">{r.label}</span>
                <span className="text-white/55">{r.problems.map((p) => p.text).join(" · ")}</span>
              </div>))}
          </div>
        </motion.div>}
      </AnimatePresence>
    </section>
  );
}

function Ring({ v }: { v: number }) {
  const c = 2 * Math.PI * 28;
  const col = v >= 80 ? "#34d399" : v >= 50 ? "#fbbf24" : "#f87171";
  return (
    <div className="relative h-16 w-16 shrink-0">
      <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
        <circle cx="32" cy="32" r="28" stroke="rgba(255,255,255,.08)" strokeWidth="5" fill="none" />
        <motion.circle cx="32" cy="32" r="28" stroke={col} strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - v / 100) }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-sm font-semibold tabular-nums">{v}</div>
    </div>
  );
}

function Energy({ idle }: { idle: PC[] }) {
  const [w, setW] = useState(150);
  const [tariff, setTariff] = useState(300);
  const [hours, setHours] = useState(6);
  const [acc, setAcc] = useState(0);
  const [busy, setBusy] = useState(false);
  const perHour = (idle.length * w) / 1000 * tariff;
  useEffect(() => { const t = setInterval(() => setAcc((a) => a + perHour / 3600), 1000); return () => clearInterval(t); }, [perHour]);
  const yearKwh = (idle.length * w / 1000) * hours * 250;
  const year = yearKwh * tariff;
  const sleepAll = async () => {
    const pin = await ensurePin(); if (!pin) return;
    setBusy(true);
    await fetch("/api/fix", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-pin": pin }, body: JSON.stringify({ items: idle.map((p) => ({ pc_id: p.id, action: "sleep" })), by: "Эрчим хүч" }) });
    setTimeout(() => setBusy(false), 3000);
  };
  return (
    <section>
      <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight"><Zap className="h-4 w-4 text-white/40" />Эрчим хүч</h2>
      <p className="mt-1 text-sm text-white/45">Хоосон асаалттай компьютерийн тооцоолсон зардал.</p>
      <div className="mt-6 text-4xl font-semibold tabular-nums text-amber-200/90">{acc.toFixed(1)}₮</div>
      <p className="mt-1 text-sm text-white/40">{idle.length} хоосон · цагт {fmt(perHour)}₮ · жилд {fmt(year)}₮ ({fmt(yearKwh)} кВт·ц)</p>
      <div className="mt-4 grid max-w-sm grid-cols-3 gap-3 text-xs text-white/40">
        <label>Ватт<input type="number" value={w} onChange={(e) => setW(+e.target.value || 0)} className="mt-1 w-full rounded-lg border border-white/10 bg-transparent px-2 py-1.5 text-white" /></label>
        <label>₮/кВт·ц<input type="number" value={tariff} onChange={(e) => setTariff(+e.target.value || 0)} className="mt-1 w-full rounded-lg border border-white/10 bg-transparent px-2 py-1.5 text-white" /></label>
        <label>Цаг/өдөр<input type="number" value={hours} onChange={(e) => setHours(+e.target.value || 0)} className="mt-1 w-full rounded-lg border border-white/10 bg-transparent px-2 py-1.5 text-white" /></label>
      </div>
      <button type="button" disabled={!idle.length || busy} onClick={sleepAll} className="mt-4 flex items-center gap-2 text-sm text-white/70 disabled:opacity-30">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
        {idle.length ? `Хоосон ${idle.length}-ийг унтраах` : "Хоосон асаалттай компьютер алга"}
      </button>
    </section>
  );
}

const CAT_ICON: Record<string, React.ReactNode> = {
  проектор: <Monitor className="h-3.5 w-3.5" />, интернэт: <Wifi className="h-3.5 w-3.5" />, компьютер: <Monitor className="h-3.5 w-3.5" />,
  цахилгаан: <Zap className="h-3.5 w-3.5" />, "програм хангамж": <Cpu className="h-3.5 w-3.5" />,
};
const SEV = (s: string) => (s === "яаралтай" || s === "өндөр" ? "text-red-300" : s === "дунд" ? "text-amber-300" : "text-white/50");

function Tickets({ issues, onChange }: { issues: Issue[]; onChange: (i: Issue) => void }) {
  const [qr, setQr] = useState("");
  useEffect(() => { QRCode.toDataURL(`${location.origin}/report`, { margin: 1, width: 180, color: { dark: "#05070d", light: "#ffffff" } }).then(setQr); }, []);
  const move = async (i: Issue, status: Issue["status"]) => {
    onChange({ ...i, status });
    await fetch(`/api/issues/${i.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
  };
  const cols: [Issue["status"], string][] = [["new", "Шинэ"], ["progress", "Хийгдэж байна"], ["done", "Шийдэгдсэн"]];
  return (
    <section>
      <div className="flex items-start gap-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight"><Camera className="h-4 w-4 text-white/40" />Тасалбар</h2>
          <p className="mt-1 text-sm text-white/45">Оюутан зураг илгээхэд энд ирнэ. Ангилал, ноцтой байдлыг AI санал болгоно.</p>
        </div>
        {qr && <a href="/report" className="ml-auto hidden items-center gap-3 sm:flex"><img src={qr} alt="Мэдэгдэл илгээх QR" className="h-16 w-16 rounded-lg bg-white p-1" /><span className="text-xs text-white/45">Утсаар<br />мэдээлэх</span></a>}
      </div>
      <div className="mt-6 grid gap-8 md:grid-cols-3">
        {cols.map(([st, t]) => {
          const list = issues.filter((i) => i.status === st);
          return (
            <div key={st}>
              <div className="text-xs text-white/40">{t} · {list.length}</div>
              <div className="mt-3 space-y-3">
                {list.length === 0 && <div className="text-sm text-white/25">Алга</div>}
                <AnimatePresence initial={false}>
                  {list.map((i) => (
                    <motion.div key={i.id} layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="border-t border-white/10 pt-3">
                      {i.photo && <img src={i.photo} alt="" className="mb-2 h-24 w-full rounded-lg object-cover" />}
                      <div className="text-sm font-medium leading-snug">{i.title}</div>
                      <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-white/40">
                        <span className={SEV(i.severity)}>{i.severity}</span>
                        <span className="inline-flex items-center gap-1">{CAT_ICON[i.category]}{i.category}</span>
                        {i.pc_id && <span className="font-mono">{i.pc_id}</span>}
                      </div>
                      {i.suggested_fix && <p className="mt-1 text-xs text-white/45">{i.suggested_fix}</p>}
                      <div className="mt-2 flex items-center text-[11px] text-white/30">
                        <span>{i.responsible} · {ago(i.created_at)}</span>
                        {st !== "done" && <button type="button" onClick={() => move(i, st === "new" ? "progress" : "done")} className="ml-auto inline-flex items-center text-white/60 hover:text-white">{st === "new" ? "Эхлэх" : "Шийдсэн"}<ChevronRight className="h-3 w-3" /></button>}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Feed({ commands, pcs }: { commands: Command[]; pcs: PC[] }) {
  const label = (id: string) => pcs.find((p) => p.id === id)?.label || id;
  return (
    <section>
      <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight"><Activity className="h-4 w-4 text-white/40" />Үйлдэл</h2>
      <p className="mt-1 text-sm text-white/45">Агент дээр гүйцэтгэсэн командууд.</p>
      <div className="mt-6 space-y-2">
        {commands.length === 0 && <div className="text-sm text-white/25">Одоогоор үйлдэл алга</div>}
        {commands.slice(0, 12).map((c) => (
          <div key={c.id} className="flex gap-3 text-sm">
            <span className="mt-0.5">{c.status === "done" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400/80" /> : c.status === "failed" ? <X className="h-3.5 w-3.5 text-red-400/80" /> : <Loader2 className="h-3.5 w-3.5 animate-spin text-white/40" />}</span>
            <span className="w-14 shrink-0 text-white/70">{label(c.pc_id)}</span>
            <span className="min-w-0 flex-1 text-white/45"><span className="text-white/75">{c.label || c.action}</span>{c.output ? <span className="block truncate text-xs text-white/35">{c.output}</span> : null}</span>
          </div>
        ))}
      </div>
    </section>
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
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-40 bg-black/50" />
      <motion.aside initial={{ x: 420 }} animate={{ x: 0 }} exit={{ x: 420 }} transition={{ type: "spring", damping: 30, stiffness: 280 }} className="scroll-thin fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-auto border-l border-white/10 bg-[#0a0d16] p-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-semibold">{pc.label}</h3>
            <div className="truncate text-sm text-white/45">{pc.hostname || "Нэргүй"} · {pc.os || "Үйлдлийн систем тодорхойгүй"}</div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <Stat k="Төлөв" v={pc.status === "broken" ? "Эвдэрсэн" : live ? (pc.power === "sleep" ? "Унтраалттай" : "Онлайн") : "Холболтгүй"} icon={live ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />} />
          <Stat k="Сүүлд" v={ago(pc.last_seen)} icon={<RefreshCw className="h-3.5 w-3.5" />} />
          <Stat k="CPU" v={`${Math.round(pc.cpu_pct || 0)}%`} icon={<Cpu className="h-3.5 w-3.5" />} />
          <Stat k="RAM" v={`${Math.round(pc.ram_pct || 0)}%`} icon={<Cpu className="h-3.5 w-3.5" />} />
          <Stat k="Диск сул" v={`${(pc.disk_free_gb ?? 0).toFixed(1)} GB`} icon={<HardDrive className="h-3.5 w-3.5" />} />
          <Stat k="Хоосон" v={pc.idle_sec != null ? `${Math.round(pc.idle_sec / 60)} мин` : "–"} icon={<MoonStar className="h-3.5 w-3.5" />} />
        </div>
        {rd && rd.problems.length > 0 && <div className="mt-5 text-sm text-amber-100/80">{rd.problems.map((p) => p.text).join(" · ")}</div>}
        <h4 className="mt-8 text-xs text-white/35">Суулгасан хэрэгсэл</h4>
        <div className="mt-2 space-y-1">
          {Object.keys(TOOL_LABELS).map((k) => (
            <div key={k} className="flex justify-between text-sm"><span className="text-white/50">{TOOL_LABELS[k]}</span>{pc.tools?.[k] ? <span className="font-mono text-emerald-200/90">{pc.tools[k]}</span> : <span className="text-white/25">—</span>}</div>
          ))}
        </div>
        <h4 className="mt-8 text-xs text-white/35">Үйлдэл</h4>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {Object.entries(ACTIONS).map(([k, a]) => (
            <button type="button" key={k} onClick={() => act(k)} className="rounded-xl border border-white/10 px-3 py-2 text-left text-sm hover:bg-white/5">
              <div>{a.label}</div>
              <div className="text-[11px] text-white/35">{a.desc}</div>
            </button>
          ))}
        </div>
        {commands.length > 0 && <div className="mt-6 space-y-1">{commands.slice(0, 6).map((c) => <div key={c.id} className="text-xs text-white/45"><span className={c.status === "done" ? "text-emerald-300" : c.status === "failed" ? "text-red-300" : "text-amber-200"}>{c.status}</span> {c.label}<div className="text-white/30">{c.output}</div></div>)}</div>}
        {issues.length > 0 && <div className="mt-6 space-y-1">{issues.map((i) => <div key={i.id} className="text-sm text-white/60">{i.title}</div>)}</div>}
      </motion.aside>
    </>
  );
}

function Stat({ icon, k, v }: { icon: React.ReactNode; k: string; v: string }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs text-white/35">{icon}{k}</div>
      <div className="mt-0.5 truncate text-white/85">{v}</div>
    </div>
  );
}
