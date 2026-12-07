import "server-only";
const MODELS = (process.env.GEMINI_MODEL || "gemini-3.5-flash,gemini-3-flash-preview,gemini-3.1-flash-lite").split(",");
type Part = { text?: string; inline_data?: { mime_type: string; data: string } };
export async function geminiJSON<T>(parts: Part[], schema: object, system?: string, timeoutMs = 25000): Promise<{ data: T; model: string }> {
  let last: unknown;
  for (const model of MODELS) {
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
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
