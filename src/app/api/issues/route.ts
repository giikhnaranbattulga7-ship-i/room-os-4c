import { write } from "@/lib/db";
import { j } from "@/lib/auth";
import { geminiJSON } from "@/lib/gemini";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const CATS = ["компьютер", "проектор", "интернэт", "суудал", "цахилгаан", "цэвэрлэгээ", "температур", "програм хангамж", "бусад"];
const schema = {
  type: "OBJECT",
  properties: {
    category: { type: "STRING", enum: CATS },
    severity: { type: "STRING", enum: ["бага", "дунд", "өндөр", "яаралтай"] },
    title: { type: "STRING", description: "Монгол хэлээр 4-9 үгтэй гарчиг" },
    summary: { type: "STRING", description: "Зурагт юу харагдаж байгааг 1-2 өгүүлбэрээр монголоор" },
    suggested_fix: { type: "STRING", description: "Засах алхам, монголоор, 1-2 өгүүлбэр" },
    responsible: { type: "STRING", enum: ["Лабын инженер", "Сүлжээний админ", "Техникийн ажилтан", "Цахилгаанчин", "Аж ахуйн алба", "Үйлчлэгч"] },
    confidence: { type: "NUMBER" },
    objects: { type: "ARRAY", items: { type: "STRING" }, description: "Зурагт таньсан гол объектууд, монголоор" },
  },
  required: ["category", "severity", "title", "summary", "suggested_fix", "responsible", "confidence", "objects"],
};
const SYS = "Чи СЭЗИС-ийн ISMD тэнхимийн 4C компьютерийн лабын техникийн асуудлыг ангилагч. Зураг болон тайлбарыг шинжилж, асуудлыг ангилж, ноцтой байдлыг үнэл. Хичээл тасалдуулах (проектор, интернэт, цахилгаан) бол өндөр/яаралтай. Аюулгүй байдлын эрсдэл (ил утас, утаа) бол яаралтай. Зөвхөн монголоор бич.";
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const text = String(b.text || "").slice(0, 600);
  const photo = typeof b.photo === "string" && b.photo.startsWith("data:image/") && b.photo.length < 1_500_000 ? b.photo : null;
  if (!text && !photo) return j({ error: "Зураг эсвэл тайлбар оруулна уу" }, 400);
  const parts: { text?: string; inline_data?: { mime_type: string; data: string } }[] = [];
  if (photo) { const [h, data] = photo.split(","); parts.push({ inline_data: { mime_type: h.slice(5, h.indexOf(";")), data } }); }
  parts.push({ text: `Өрөө: 4C${b.pc_id ? `, компьютер: ${b.pc_id}` : ""}. Хэрэглэгчийн тайлбар: ${text || "(тайлбаргүй, зөвхөн зураг)"}` });
  let ai: Record<string, unknown>; let model = "";
  try { const r = await geminiJSON<Record<string, unknown>>(parts, schema, SYS, 30000); ai = r.data; model = r.model; }
  catch (e) {
    console.error("gemini triage", e);
    const t = text.toLowerCase();
    const K: [string, RegExp, string, string][] = [["проектор", /проектор|projector|дэлгэц|hdmi/, "Техникийн ажилтан", "өндөр"], ["интернэт", /интернэт|wifi|wi-fi|сүлжээ|internet/, "Сүлжээний админ", "өндөр"], ["цахилгаан", /цахилгаан|розетк|утас|залгуур/, "Цахилгаанчин", "өндөр"], ["компьютер", /компьютер|pc|монитор|гар |хулгана/, "Лабын инженер", "дунд"], ["температур", /халуун|хүйтэн|агаар/, "Аж ахуйн алба", "дунд"], ["суудал", /сандал|ширээ|суудал/, "Аж ахуйн алба", "бага"], ["цэвэрлэгээ", /бохир|хог|цэвэр/, "Үйлчлэгч", "бага"]];
    const hit = K.find(([, re]) => re.test(t));
    ai = { category: hit?.[0] || "бусад", severity: hit?.[3] || "дунд", title: text.slice(0, 60) || "Зурагтай шинэ асуудал", summary: text, suggested_fix: "Хариуцагч газар дээр нь шалгана.", responsible: hit?.[2] || "Лабын инженер", confidence: 0, objects: [] };
  }
  const issue = await write("issue.create", {
    room_id: "4C", pc_id: b.pc_id || "", category: ai.category, severity: ai.severity, title: ai.title, summary: ai.summary,
    suggested_fix: ai.suggested_fix, responsible: ai.responsible, photo, reporter: String(b.reporter || "Оюутан").slice(0, 40),
    source: photo ? "photo" : "text", ai: { ...ai, model, user_text: text },
  });
  return j({ issue, ai, model });
}
