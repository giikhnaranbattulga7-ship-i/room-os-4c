"use client";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
let sb: SupabaseClient | null = null;
export function supa() {
  if (!sb) sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { realtime: { params: { eventsPerSecond: 20 } } });
  return sb;
}
export function getPin() { return typeof window === "undefined" ? "" : localStorage.getItem("roomos_pin") || ""; }
export async function ensurePin(): Promise<string | null> {
  let pin = getPin();
  if (pin) return pin;
  pin = window.prompt("Админ PIN оруулна уу") || "";
  if (!pin) return null;
  const r = await fetch("/api/pin", { method: "POST", headers: { "x-admin-pin": pin } });
  if (!r.ok) { alert("PIN буруу"); return null; }
  localStorage.setItem("roomos_pin", pin); return pin;
}
export const cn = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");
export function ago(iso: string | null) {
  if (!iso) return "–"; const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.round(s)} сек өмнө`; if (s < 3600) return `${Math.round(s / 60)} мин өмнө`; if (s < 86400) return `${Math.round(s / 3600)} цаг өмнө`; return `${Math.round(s / 86400)} өдөр өмнө`;
}
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
