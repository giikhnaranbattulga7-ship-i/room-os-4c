import { select, write } from "@/lib/db";
import { j } from "@/lib/auth";
import { geminiJSON } from "@/lib/gemini";
import { PRESETS, TOOL_KEYS } from "@/lib/catalog";
import { evaluate } from "@/lib/readiness";
import type { PC, Requirements } from "@/lib/types";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const schema = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING", description: "Монгол хэлээр богино гарчиг, жишээ: 'SWM231 · React Native/Expo лаб'" },
    course: { type: "STRING", nullable: true },
    tools: { type: "ARRAY", items: { type: "OBJECT", properties: { key: { type: "STRING", enum: TOOL_KEYS }, min: { type: "STRING", nullable: true } }, required: ["key"] } },
    min_ram_gb: { type: "NUMBER", nullable: true }, min_disk_free_gb: { type: "NUMBER", nullable: true },
    internet: { type: "BOOLEAN", nullable: true }, max_latency_ms: { type: "NUMBER", nullable: true },
  },
  required: ["title", "tools"],
};
const SYS = `Чи ISMD-ийн 4C компьютерийн лабын туслах. Багшийн хүсэлтийг техникийн шаардлагын JSON болгон хөрвүүл.
Боломжит хэрэгслийн key: ${TOOL_KEYS.join(", ")}. "Expo", "React Native", "EAS" гэвэл eas + node(20+) + npm + git нэм. "Android" гэвэл android_studio, java 17.
Хувилбар хэлсэн бол min-д "20.0.0" гэх мэт бич. Хэлээгүй бол min null. Хичээлийн код (SWM231 гэх мэт) байвал course-д бич.
Мобайл/веб хөгжүүлэлтэд ихэвчлэн internet=true, min_disk_free_gb 10. Хэрэглэгчийн дурдаагүй зүйлийг хэт нэмэхгүй.`;

function localParse(q: string, preset?: string): Requirements {
  const base: Requirements = preset ? JSON.parse(JSON.stringify(PRESETS[preset])) : { title: "Хүсэлтийн шаардлага", tools: [] };
  const t = q.toLowerCase(); const add = (key: string, min?: string) => { const ex = base.tools.find((x) => x.key === key); if (ex) { if (min) ex.min = min; } else base.tools.push({ key, min }); };
  const nodeV = t.match(/node(?:\.js)?\s*(\d{2})/); if (nodeV || t.includes("node")) add("node", nodeV ? `${nodeV[1]}.0.0` : undefined);
  if (/expo|eas|react native/.test(t)) { add("eas"); add("npm"); add("git"); if (!nodeV) add("node", "20.0.0"); }
  const pyV = t.match(/python\s*(\d\.\d+)/); if (t.includes("python")) add("python", pyV ? pyV[1] : undefined);
  const jV = t.match(/java\s*(\d{1,2})/); if (t.includes("java")) add("java", jV ? jV[1] : undefined);
  if (t.includes("android")) { add("android_studio"); add("java", "17"); }
  if (/vs ?code|visual studio/.test(t)) add("vscode"); if (t.includes("git")) add("git"); if (t.includes("docker")) add("docker");
  if (/интернэт|internet|wifi/.test(t)) base.internet = true;
  if (!base.tools.length) return PRESETS.SWM231;
  return base;
}

export async function POST(req: Request) {
  const t0 = Date.now();
  const b = await req.json().catch(() => ({}));
  const room = String(b.room || "4C").replace(/[^A-Za-z0-9]/g, "");
  let reqs: Requirements | null = null; let ai = false; let model = "";
  if (b.preset && PRESETS[b.preset]) reqs = PRESETS[b.preset];
  else if (typeof b.query === "string" && b.query.trim()) {
    const q = b.query.trim().slice(0, 500);
    const preset = Object.keys(PRESETS).find((k) => q.toUpperCase().includes(k));
    if (!process.env.GEMINI_API_KEY) reqs = localParse(q, preset);
    else try {
      const r = await geminiJSON<Requirements>([{ text: `Багшийн хүсэлт: "${q}"${preset ? `\nЭнэ хичээлийн стандарт шаардлага: ${JSON.stringify(PRESETS[preset])}` : ""}` }], schema, SYS, 12000);
      reqs = r.data; ai = true; model = r.model;
      reqs.tools = (reqs.tools || []).filter((t) => TOOL_KEYS.includes(t.key));
    } catch (e) {
      console.error("gemini readiness", e);
      reqs = localParse(q, preset);
    }
  }
  if (!reqs) return j({ error: "query эсвэл preset шаардлагатай" }, 400);
  await write("demo.tick", { room_id: room }).catch(() => {});
  const pcs = await select<PC[]>(`pcs?room_id=eq.${room}&order=seat.asc`);
  const res = evaluate(pcs, reqs, ai, Date.now() - t0);
  return j({ ...res, model });
}
