import type { PC } from "./types";

/** A heartbeat newer than this still belongs on the seat map. */
export const STALE_MS = 10 * 60 * 1000;
/** Green "online" if a heartbeat arrived inside this window. */
export const LIVE_MS = 25_000;

/** Titles inserted by supabase-sql/005_seed.sql. Real reports never use this exact set with an empty ai payload. */
export const SEEDED_ISSUE_TITLES = [
  "PC-12-ийн дэлгэц асахгүй байна",
  "4C-ийн проектор анивчаад унтарна",
  "Танхим хэт халуун (28°C)",
  "3-р эгнээний розетка ажиллахгүй",
  "PC-04 дээр Node.js хуучин",
  "Wi-Fi тасалддаг",
] as const;

export function isSeededIssue(title: string) {
  return (SEEDED_ISSUE_TITLES as readonly string[]).includes(title);
}

export function ageMs(pc: { last_seen: string | null }, now = Date.now()) {
  if (!pc.last_seen) return Number.POSITIVE_INFINITY;
  const t = new Date(pc.last_seen).getTime();
  return Number.isFinite(t) ? now - t : Number.POSITIVE_INFINITY;
}

export function isFresh(pc: { last_seen: string | null }, now = Date.now()) {
  return ageMs(pc, now) < STALE_MS;
}

export function isLive(pc: { online: boolean; last_seen: string | null }, now = Date.now()) {
  return !!pc.online && ageMs(pc, now) < LIVE_MS;
}

export function bySeat(a: PC, b: PC) {
  return (a.seat || 99) - (b.seat || 99) || a.label.localeCompare(b.label, "mn");
}
