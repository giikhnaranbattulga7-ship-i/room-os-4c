import Link from "next/link";
import { ArrowRight, Bot, Camera, Cpu, Radio, ShieldCheck, Wrench, Zap } from "lucide-react";
import { STATS } from "@/lib/catalog";

export default function Home() {
  return (
    <div className="grid-bg min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute left-1/2 top-[-200px] h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-500/20 via-cyan-500/20 to-violet-500/20 blur-3xl" />
      <nav className="relative mx-auto flex max-w-6xl items-center gap-3 px-6 py-5">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-black"><Radio className="h-5 w-5" /></div>
        <span className="font-semibold tracking-tight">Room OS</span><span className="text-xs text-white/40">ISMD · СЭЗИС</span>
        <div className="ml-auto flex gap-2 text-sm">
          <Link href="/agent" className="rounded-xl px-3 py-2 text-white/70 hover:text-white">Агент суулгах</Link>
          <Link href="/room/4C" className="rounded-xl bg-white px-4 py-2 font-semibold text-black">4C самбар</Link>
        </div>
      </nav>
      <section className="relative mx-auto max-w-6xl px-6 pb-10 pt-14 text-center sm:pt-20">
        <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70"><span className="live-dot h-2 w-2 rounded-full bg-emerald-400 text-emerald-400" />4C танхимд шууд ажиллаж байна</div>
        <h1 className="mx-auto max-w-4xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
          Хичээл эхлэхээс өмнө 4C-ийн компьютер бүр <span className="bg-gradient-to-r from-emerald-300 via-cyan-300 to-violet-300 bg-clip-text text-transparent">бэлэн эсэхийг AI 10 секундэд</span> шалгаад, эвдэрсэнийг нь өөрөө засна.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base text-white/55 sm:text-lg">Компьютер бүр дээрх жижиг агент төлөвөө 5 секунд тутам илгээнэ. Багш «SWM231-д бэлэн үү?» гэж асуухад AI холбогдсон компьютер бүрийг шалгаж, дутуу зүйлийг нэг товчоор засна.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/room/4C" className="group flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 py-3.5 font-semibold text-black shadow-xl shadow-emerald-500/20">4C-ийн дижитал ихрийг нээх<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></Link>
          <Link href="/report" className="flex items-center gap-2 rounded-2xl border border-white/15 px-6 py-3.5 font-semibold text-white/85 hover:bg-white/5"><Camera className="h-4 w-4" />Асуудал мэдээлэх</Link>
        </div>
      </section>
      <section className="relative mx-auto grid max-w-6xl grid-cols-2 gap-3 px-6 pb-14 md:grid-cols-5">
        {STATS.map((s) => (
          <div key={s.value + s.src} className="glass rounded-2xl p-4">
            <div className="text-3xl font-semibold tracking-tight text-white">{s.value}</div>
            <div className="mt-1 text-xs leading-snug text-white/55">{s.text}</div>
            <div className="mt-2 text-[10px] uppercase tracking-wider text-white/30">Эх сурвалж: {s.src}</div>
          </div>))}
      </section>
      <section className="relative mx-auto max-w-6xl px-6 pb-10">
        <div className="glass rounded-2xl p-5 text-sm text-white/65"><b className="text-white">Яагаад шинэ шийдэл вэ?</b> LabStats (их сургуулийн лиценз жилд $1,500-аас) LabMaps-аар суудлыг чөлөөтэй/завгүй/офлайн гэж харуулдаг ч «4C SWM231-д Node 20, Expo бэлэн үү?» гэж асуухад хариулж, дутууг нь нэг товчоор засдаггүй. Room OS яг үүнийг хийнэ.
          <div className="mt-1 text-[10px] uppercase tracking-wider text-white/30">Эх сурвалж: labstats.com/pricing · Edurio/Schools Week 2026 · ASUS/Education Business 2025 · Flenghi, Humboldt State 2017</div></div>
      </section>
      <section className="relative mx-auto grid max-w-6xl gap-4 px-6 pb-20 md:grid-cols-3">
        {[
          { i: <Cpu className="h-5 w-5" />, t: "1. Live агент", d: "node agent.js — Windows, macOS, Linux. CPU, RAM, диск, интернэт, Node/Git/Expo/Python/VS Code хувилбар, хоосон хугацааг 5 сек тутам." },
          { i: <Bot className="h-5 w-5" />, t: "2. AI шалгалт", d: "Багшийн өгүүлбэрийг Gemini шаардлага болгон хөрвүүлж, дүрмийн хөдөлгүүр PC бүрийг үнэлнэ. Монгол тайлан + засах төлөвлөгөө." },
          { i: <Wrench className="h-5 w-5" />, t: "3. Нэг товчоор засна", d: "Зөвхөн зөвшөөрөгдсөн (whitelist) командууд: eas-cli суулгах, кэш цэвэрлэх, sleep. Үр дүн шууд самбарт." },
          { i: <Zap className="h-5 w-5" />, t: "Эрчим хүч", d: "Хоосон асаалттай PC-ийн кВт·ц, ₮-ийг тоолж, нэг товчоор унтраана." },
          { i: <Camera className="h-5 w-5" />, t: "Зураг → тасалбар", d: "Проектор, кабель, розетканы зургийг Gemini Vision ангилж, хариуцагчид онооно." },
          { i: <ShieldCheck className="h-5 w-5" />, t: "Аюулгүй", d: "Room token, админ PIN, командын whitelist. Нууц түлхүүр зөвхөн сервер дээр." },
        ].map((f) => (
          <div key={f.t} className="glass rounded-2xl p-5"><div className="mb-3 grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-cyan-300">{f.i}</div><div className="font-semibold">{f.t}</div><p className="mt-1 text-sm leading-relaxed text-white/55">{f.d}</p></div>))}
      </section>
      <footer className="pb-10 text-center text-xs text-white/30">Room OS · ISMD Hackathon 2026 · СЭЗИС</footer>
    </div>
  );
}
