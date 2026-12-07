import { j } from "@/lib/auth";
export const dynamic = "force-dynamic";

// The seat map used to poll this every few seconds to animate seeded demo PCs.
// Simulation is gone. The route stays so an old tab gets a quiet no-op instead of an error.
export async function POST() {
  return j({ ok: true, disabled: true, processed: 0 });
}
