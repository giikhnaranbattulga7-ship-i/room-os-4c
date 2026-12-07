import { write } from "@/lib/db";
import { adminOk, j } from "@/lib/auth";
export async function POST(req: Request) {
  if (!adminOk(req)) return j({ error: "PIN" }, 401);
  return j(await write("demo.reset", {}));
}
