import "server-only";
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SECRET = process.env.DB_SECRET!;

export async function select<T = unknown>(path: string): Promise<T> {
  const r = await fetch(`${URL}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` }, cache: "no-store" });
  if (!r.ok) throw new Error(`select ${path}: ${r.status} ${await r.text()}`);
  return r.json();
}
export async function write<T = unknown>(op: string, payload: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${URL}/rest/v1/rpc/app_write`, {
    method: "POST", cache: "no-store",
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ secret: SECRET, op, payload }),
  });
  if (!r.ok) throw new Error(`write ${op}: ${r.status} ${await r.text()}`);
  return r.json();
}
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${URL}/rest/v1/rpc/${fn}`, {
    method: "POST", cache: "no-store",
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!r.ok) {
    await r.arrayBuffer().catch(() => null);
    throw new Error(`rpc ${fn}: ${r.status}`);
  }
  return r.json();
}
