"use client";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Camera, CheckCircle2, ImagePlus, Loader2, Radio, Send, Sparkles } from "lucide-react";

async function shrink(file: File): Promise<string> {
  const img = document.createElement("img"); const url = URL.createObjectURL(file);
  await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = url; });
  const max = 1024; const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
  return c.toDataURL("image/jpeg", 0.8);
}
type Res = { issue: { id: string }; ai: { category: string; severity: string; title: string; summary: string; suggested_fix: string; responsible: string; confidence: number; objects: string[] }; model: string };

export default function Report() {
  const [photo, setPhoto] = useState<string | null>(null);
  const [text, setText] = useState(""); const [pc, setPc] = useState("");
  const [busy, setBusy] = useState(false); const [res, setRes] = useState<Res | null>(null); const [err, setErr] = useState("");
  const cam = useRef<HTMLInputElement>(null); const gal = useRef<HTMLInputElement>(null);
  const pick = async (f?: File) => { if (f) setPhoto(await shrink(f)); };
  const send = async () => {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/issues", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ photo, text, pc_id: pc ? `4C-${pc.padStart(2, "0")}` : "" }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error); setRes(d);
    } catch (e) { setErr(String(e)); } finally { setBusy(false); }
  };
  return (
    <div className="grid-bg min-h-dvh px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="mx-auto max-w-md">
        <div className="mb-5 flex items-center gap-2"><div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-500 text-black"><Radio className="h-4 w-4" /></div><div className="leading-tight"><div className="font-semibold">Room OS</div><div className="text-[11px] text-white/45">4C · Асуудал мэдээлэх</div></div></div>
        {!res ? (<>
          <h1 className="text-3xl font-semibold tracking-tight">Юу эвдэрсэн бэ?</h1>
          <p className="mt-2 text-base text-white/60">Зураг аваад илгээхэд AI өөрөө ангилж, хариуцагчид нь хүргэнэ. Интернэт удаан байвал хэдэн секунд хүлээнэ үү.</p>
          <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <input ref={gal} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          {photo ? (
            <div className="relative mt-5 overflow-hidden rounded-3xl border border-white/10"><img src={photo} alt="" className="max-h-80 w-full object-cover" /><button onClick={() => setPhoto(null)} className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs">Солих</button></div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button onClick={() => cam.current?.click()} className="glass flex min-h-36 aspect-square flex-col items-center justify-center gap-2 rounded-3xl text-base font-semibold active:scale-[0.98]"><Camera className="h-8 w-8 text-cyan-300" />Зураг авах</button>
              <button onClick={() => gal.current?.click()} className="glass flex min-h-36 aspect-square flex-col items-center justify-center gap-2 rounded-3xl text-base font-semibold active:scale-[0.98]"><ImagePlus className="h-8 w-8 text-violet-300" />Зураг сонгох</button>
            </div>)}
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Нэмэлт тайлбар (заавал биш): проектор анивчаад унтарч байна…" className="glass mt-4 w-full rounded-2xl p-3 text-sm outline-none placeholder:text-white/30" />
          <label className="mt-3 flex items-center gap-3 text-sm text-white/60">Компьютерийн дугаар<input value={pc} onChange={(e) => setPc(e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" placeholder="ж: 12" className="glass w-24 rounded-xl px-3 py-2 text-white outline-none" /><span className="text-xs text-white/35">(заавал биш)</span></label>
          {err && <p className="mt-3 text-sm text-red-300">{err}</p>}
          <button disabled={busy || (!photo && !text.trim())} onClick={send} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-4 text-lg font-semibold text-black disabled:opacity-40 sticky bottom-4 shadow-xl shadow-emerald-500/20">
            {busy ? <><Loader2 className="h-5 w-5 animate-spin" />AI шинжилж байна…</> : <><Send className="h-5 w-5" />Илгээх</>}</button>
        </>) : (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center gap-2 text-emerald-300"><CheckCircle2 className="h-6 w-6" /><span className="text-lg font-semibold">Хүлээн авлаа!</span></div>
            <p className="mt-1 text-sm text-white/50">Тасалбар 4C самбар дээр шууд гарлаа.</p>
            <div className="glass mt-5 rounded-3xl p-5">
              {photo && <img src={photo} alt="" className="mb-4 h-40 w-full rounded-2xl object-cover" />}
              <div className="flex items-center gap-1.5 text-xs text-violet-300"><Sparkles className="h-3.5 w-3.5" />AI ангилалт · {Math.round((res.ai.confidence || 0) * (res.ai.confidence > 1 ? 1 : 100))}% итгэлтэй</div>
              <div className="mt-2 text-lg font-semibold">{res.ai.title}</div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs"><span className="rounded-md bg-white/10 px-2 py-0.5">{res.ai.category}</span><span className="rounded-md bg-red-400/15 px-2 py-0.5 text-red-200">{res.ai.severity}</span><span className="rounded-md bg-white/10 px-2 py-0.5">→ {res.ai.responsible}</span></div>
              <p className="mt-3 text-sm text-white/70">{res.ai.summary}</p>
              <div className="mt-3 rounded-xl bg-white/[0.04] p-3 text-sm"><div className="text-xs text-white/40">Санал болгох засвар</div>{res.ai.suggested_fix}</div>
              {res.ai.objects?.length > 0 && <div className="mt-3 flex flex-wrap gap-1">{res.ai.objects.map((o) => <span key={o} className="rounded bg-white/5 px-1.5 py-0.5 text-[11px] text-white/50">{o}</span>)}</div>}
            </div>
            <button onClick={() => { setRes(null); setPhoto(null); setText(""); setPc(""); }} className="mt-4 w-full rounded-2xl border border-white/15 py-3 text-sm">Өөр асуудал мэдээлэх</button>
          </motion.div>)}
      </div>
    </div>
  );
}
