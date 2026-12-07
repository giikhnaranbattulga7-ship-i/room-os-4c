import "server-only";
import { write } from "@/lib/db";
import { getVercelOidcToken } from "@vercel/oidc";

let memKey: string | null = null;
async function resolveKey(): Promise<string> {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (memKey) return memKey;
  try {
    const r = await write<{ v?: string }>("cfg.get", { k: "gemini_api_key" });
    if (r?.v) memKey = r.v;
  } catch { /* no key yet */ }
  return memKey || "";
}

const MODELS = (process.env.GEMINI_MODEL || "gemini-3.5-flash,gemini-3-flash-preview,gemini-3.1-flash-lite").split(",");
const GW_MODELS = (process.env.GATEWAY_MODEL || "google/gemini-3.5-flash,google/gemini-3-flash,google/gemini-2.5-flash").split(",");
type Part = { text?: string; inline_data?: { mime_type: string; data: string } };

async function viaGoogle<T>(parts: Part[], schema: object, system: string | undefined, timeoutMs: number, key: string) {
  let last: unknown;
  for (const model of MODELS) {
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          contents: [{ role: "user", parts }],
          generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 0.2 },
        }),
      });
      clearTimeout(t);
      if (!r.ok) throw new Error(`${model} ${r.status} ${(await r.text()).slice(0, 300)}`);
      const d = await r.json();
      const text = d.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
      return { data: JSON.parse(text) as T, model };
    } catch (e) { last = e; }
  }
  throw last;
}

// Vercel AI Gateway (OIDC auth on Vercel, or AI_GATEWAY_API_KEY), OpenAI-compatible.
async function viaGateway<T>(parts: Part[], schema: object, system: string | undefined, timeoutMs: number) {
  const token = process.env.AI_GATEWAY_API_KEY || (await getVercelOidcToken().catch(() => ""));
  if (!token) throw new Error("no gateway token");
  const content = parts.map((p) => p.inline_data ? { type: "image_url", image_url: { url: `data:${p.inline_data.mime_type};base64,${p.inline_data.data}` } } : { type: "text", text: p.text || "" });
  let last: unknown;
  for (const model of GW_MODELS) {
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const r = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          model, temperature: 0.2,
          response_format: { type: "json_schema", json_schema: { name: "result", schema: toJsonSchema(schema) } },
          messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content }],
        }),
      });
      clearTimeout(t);
      if (!r.ok) throw new Error(`gw ${model} ${r.status} ${(await r.text()).slice(0, 300)}`);
      const d = await r.json();
      let text: string = d.choices?.[0]?.message?.content || "";
      text = text.replace(/^```(json)?/m, "").replace(/```\s*$/m, "").trim();
      return { data: JSON.parse(text) as T, model };
    } catch (e) { last = e; }
  }
  throw last;
}
// Convert Gemini-style schema (OBJECT/STRING, nullable) to JSON Schema.
function toJsonSchema(s: any): any { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!s || typeof s !== "object") return s;
  const out: any = {}; // eslint-disable-line @typescript-eslint/no-explicit-any
  for (const [k, v] of Object.entries(s)) {
    if (k === "type") out.type = String(v).toLowerCase();
    else if (k === "nullable") continue;
    else if (k === "properties") out.properties = Object.fromEntries(Object.entries(v as object).map(([pk, pv]) => [pk, toJsonSchema(pv)]));
    else if (k === "items") out.items = toJsonSchema(v);
    else out[k] = v;
  }
  if (s.nullable) out.type = [out.type, "null"];
  return out;
}

export async function geminiJSON<T>(parts: Part[], schema: object, system?: string, timeoutMs = 25000): Promise<{ data: T; model: string }> {
  const key = await resolveKey();
  if (key) {
    try { return await viaGoogle<T>(parts, schema, system, timeoutMs, key); } catch (e) { console.error("google failed, trying gateway", (e as Error).message?.slice(0, 180)); }
  }
  return viaGateway<T>(parts, schema, system, timeoutMs);
}
export async function hasGeminiKey() { return !!(await resolveKey()); }

