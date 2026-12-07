import { adminOk, j } from "@/lib/auth";
export async function POST(req: Request) { return adminOk(req) ? j({ ok: true }) : j({ error: "PIN буруу" }, 401); }
