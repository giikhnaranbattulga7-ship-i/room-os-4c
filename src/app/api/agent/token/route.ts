import { adminOk, j } from "@/lib/auth";
export async function POST(req: Request) {
  if (!adminOk(req)) return j({ error: "PIN буруу" }, 401);
  return j({ token: process.env.AGENT_TOKEN });
}
