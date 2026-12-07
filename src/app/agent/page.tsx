"use client";
import { useEffect, useState } from "react";
import { Copy, Download, KeyRound, Radio, ShieldCheck } from "lucide-react";

export default function AgentPage() {
  const [origin, setOrigin] = useState(""); const [seat, setSeat] = useState("1"); const [token, setToken] = useState(""); const [pin, setPin] = useState(""); const [err, setErr] = useState(""); const [copied, setCopied] = useState("");
  useEffect(() => { setOrigin(location.origin); const p = localStorage.getItem("roomos_pin"); if (p) unlock(p); }, []);
  const unlock = async (p: string) => {
    const r = await fetch("/api/agent/token", { method: "POST", headers: { "x-admin-pin": p } });
    if (!r.ok) { setErr("PIN буруу"); return; } const d = await r.json(); setToken(d.token); localStorage.setItem("roomos_pin", p); setErr("");
  };
  const tk = token || "<ROOM_TOKEN>";
  const args = `--server ${origin} --room 4C --seat ${seat} --token ${tk}`;
  const cmds = [
    { os: "Windows (PowerShell)", c: `iwr ${origin}/agent.js -OutFile agent.js; node agent.js ${args}` },
    { os: "macOS / Linux", c: `curl -fsSL ${origin}/agent.js -o agent.js && node agent.js ${args}` },
  ];
  const copy = (c: string) => { navigator.clipboard.writeText(c); setCopied(c); setTimeout(() => setCopied(""), 1500); };
  return (
    <div className="grid-bg min-h-screen px-5 py-8">
      <div className="mx-auto max-w-3xl">
        <a href="/" className="flex items-center gap-2"><div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-500 text-black"><Radio className="h-4 w-4" /></div><span className="font-semibold">Room OS</span></a>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight">Агент суулгах</h1>
        <p className="mt-2 text-white/55">Компьютер бүр дээр нэг команд. Node.js 18+ хэрэгтэй, нэмэлт сан шаардлагагүй. Ажиллангуут 4C самбар дээр <b className="text-cyan-300">LIVE</b> гэж гарна.</p>
        {!token && <div className="glass mt-6 flex flex-wrap items-center gap-3 rounded-2xl p-4"><KeyRound className="h-5 w-5 text-amber-300" /><span className="text-sm">Room token харахын тулд админ PIN оруулна уу</span>
          <input value={pin} onChange={(e) => setPin(e.target.value)} type="password" className="ml-auto w-32 rounded-lg bg-white/5 px-3 py-2 text-sm outline-none" placeholder="PIN" />
          <button onClick={() => unlock(pin)} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black">Нээх</button>{err && <span className="text-xs text-red-300">{err}</span>}</div>}
        <div className="mt-6 flex items-center gap-3"><span className="text-sm text-white/60">Суудлын дугаар (1–25):</span>
          <input value={seat} onChange={(e) => setSeat(e.target.value.replace(/\D/g, "").slice(0, 2) || "1")} className="w-20 rounded-lg bg-white/5 px-3 py-2 font-mono outline-none" /></div>
        <div className="mt-4 space-y-3">
          {cmds.map((x) => (<div key={x.os} className="glass rounded-2xl p-4"><div className="mb-2 flex items-center text-xs text-white/50">{x.os}<button onClick={() => copy(x.c)} className="ml-auto flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-white/80"><Copy className="h-3 w-3" />{copied === x.c ? "Хуулсан" : "Хуулах"}</button></div>
            <code className="block break-all font-mono text-[13px] text-emerald-200">{x.c}</code></div>))}
        </div>
        <a href="/agent.js" download className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm"><Download className="h-4 w-4" />agent.js татах</a>
        {token && <button onClick={async () => { if (!confirm("Демо өгөгдлийг анхны байдалд нь буцаах уу?")) return; const r = await fetch("/api/admin/reset", { method: "POST", headers: { "x-admin-pin": localStorage.getItem("roomos_pin") || "" } }); alert(r.ok ? "Демо шинэчлэгдлээ" : "Алдаа"); }} className="ml-3 mt-4 inline-flex items-center gap-2 rounded-xl border border-red-300/30 px-4 py-2 text-sm text-red-200">Демо reset</button>}
        <div className="glass mt-8 rounded-2xl p-5 text-sm text-white/65">
          <div className="mb-2 flex items-center gap-2 font-semibold text-white"><ShieldCheck className="h-4 w-4 text-emerald-300" />Аюулгүй байдал</div>
          <ul className="list-disc space-y-1 pl-5">
            <li>Агент зөвхөн whitelist команд гүйцэтгэнэ: rescan, install_eas (npm i -g eas-cli), clean_cache (npm cache clean), install_node, sleep, wake.</li>
            <li><code>--allow-install</code> тугтай үед л Node.js суулгана (winget/brew). <code>--allow-power</code> тугтай үед л бодитоор sleep хийнэ, үгүй бол симуляц.</li>
            <li>Room token-гүй хүсэлтийг сервер 401-ээр буцаана. Gemini, өгөгдлийн сангийн нууц түлхүүр зөвхөн сервер дээр.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
