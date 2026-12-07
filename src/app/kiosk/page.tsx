"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Radio } from "lucide-react";
import type { PC, Readiness } from "@/lib/types";
import { isFresh, isLive } from "@/lib/presence";

export default function Kiosk() {
  const [pcs, setPcs] = useState<PC[]>([]); const [rd, setRd] = useState<Readiness | null>(null);
  const [qrA, setQrA] = useState(""); const [qrR, setQrR] = useState(""); const [now, setNow] = useState(Date.now());
  useEffect(() => {
    QRCode.toDataURL(`${location.origin}/agent`, { margin: 1, width: 260 }).then(setQrA);
    QRCode.toDataURL(`${location.origin}/report`, { margin: 1, width: 260 }).then(setQrR);
    const load = async () => {
      try {
        const s = await fetch("/api/state", { cache: "no-store" }).then((r) => r.json());
        if (Array.isArray(s.pcs)) setPcs(s.pcs);
        const r = await fetch("/api/readiness", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preset: "SWM231" }) }).then((res) => res.json());
        if (r?.counts) setRd(r);
      } catch { /* keep the last good frame */ }
    };
    load(); const t = setInterval(load, 10000); const c = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(t); clearInterval(c); };
  }, []);
  const fresh = pcs.filter((p) => isFresh(p, now));
  const live = fresh.filter((p) => isLive(p, now));
  return (
    <div className="grid-bg flex min-h-screen flex-col p-10">
      <div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-black"><Radio className="h-7 w-7" /></div>
        <div><div className="text-3xl font-semibold">Room OS · 4C</div><div className="text-white/50">ISMD Компьютерийн лаб</div></div>
        <div className="ml-auto font-mono text-6xl tabular-nums">{new Date(now).toTimeString().slice(0, 5)}</div></div>
      <div className="mt-12 grid flex-1 grid-cols-3 gap-8">
        <div className="glass flex flex-col justify-center rounded-[2rem] p-10"><div className="text-2xl text-white/50">Холбогдсон</div><div className="text-[9rem] font-semibold leading-none tabular-nums text-emerald-300">{live.length}<span className="text-5xl text-white/30">/{fresh.length}</span></div></div>
        <div className="glass flex flex-col justify-center rounded-[2rem] p-10"><div className="text-2xl text-white/50">SWM231 (Node 20, Expo)</div><div className="text-[9rem] font-semibold leading-none tabular-nums text-cyan-300">{rd?.counts.ready ?? "–"}<span className="text-5xl text-white/30">/{rd?.counts.total ?? "–"}</span></div><div className="mt-2 text-xl text-white/50">бэлэн</div></div>
        <div className="glass flex flex-col items-center justify-center gap-6 rounded-[2rem] p-8">
          <div className="flex gap-6">
            {qrA && <div className="text-center"><img src={qrA} alt="" className="h-44 w-44 rounded-2xl bg-white p-2" /><div className="mt-2 text-white/60">Агент холбох</div></div>}
            {qrR && <div className="text-center"><img src={qrR} alt="" className="h-44 w-44 rounded-2xl bg-white p-2" /><div className="mt-2 text-white/60">Асуудал мэдээлэх</div></div>}
          </div>
        </div>
      </div>
    </div>
  );
}
