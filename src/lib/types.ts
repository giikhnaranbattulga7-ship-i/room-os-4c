export type Tools = Record<string, string>;
export type PC = {
  id: string; room_id: string; label: string; row_no: number; col_no: number; seat: number | null;
  status: "working" | "broken" | "repair"; hostname: string | null; os: string | null; platform: string | null;
  cpu_model: string | null; ram_gb: number | null; disk_gb: number | null; cpu_pct: number | null; ram_pct: number | null;
  disk_free_gb: number | null; latency_ms: number | null; idle_sec: number | null; internet: boolean | null;
  online: boolean; last_seen: string | null; agent_version: string | null; tools: Tools; is_demo: boolean; power: string | null; note: string | null;
};
export type Issue = {
  id: string; room_id: string; pc_id: string | null; category: string; severity: string; title: string; summary: string | null;
  suggested_fix: string | null; responsible: string | null; status: "new" | "progress" | "done"; photo: string | null;
  reporter: string | null; source: string | null; created_at: string; updated_at: string;
};
export type Command = {
  id: string; pc_id: string; action: string; label: string | null; status: "queued" | "running" | "done" | "failed";
  output: string | null; requested_by: string | null; created_at: string; started_at: string | null; finished_at: string | null;
};
export type Room = { id: string; name: string; kind: string; capacity: number; description: string | null };
export type Slot = { id: number; room_id: string; weekday: number; start_time: string; end_time: string; course_code: string; course_name: string; teacher: string | null };

export type ToolReq = { key: string; min?: string | null };
export type Requirements = {
  title: string; course?: string | null; tools: ToolReq[]; min_ram_gb?: number | null; min_disk_free_gb?: number | null;
  internet?: boolean | null; max_latency_ms?: number | null;
};
export type PcProblem = { text: string; action?: string; hard?: boolean; kind?: string };
export type PcResult = { pc_id: string; label: string; state: "ready" | "fixable" | "blocked" | "offline"; problems: PcProblem[]; is_demo: boolean };
export type Readiness = {
  requirements: Requirements; results: PcResult[]; score: number;
  counts: { ready: number; fixable: number; blocked: number; offline: number; total: number };
  summary: string; ai: boolean; ms: number; model?: string;
};
