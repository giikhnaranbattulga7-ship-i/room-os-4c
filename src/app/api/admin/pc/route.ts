import { rpc } from "@/lib/db";
import { adminOk, j } from "@/lib/auth";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!adminOk(req)) return j({ error: "Админ PIN шаардлагатай" }, 401);
  const b = await req.json().catch(() => ({}));
  const id = String(b.id || "");
  if (!/^[A-Za-z0-9]{1,8}-\d{2}$/.test(id)) return j({ error: "Компьютерийн дугаар буруу" }, 400);
  try {
    await rpc("app_delete_pc", { secret: process.env.DB_SECRET, pc_id: id });
    return j({ ok: true });
  } catch (e) {
    const missing = String(e).includes("404");
    return j(
      { error: missing ? "Устгах функц суугаагүй байна. sql/remove_demo_pcs.sql ажиллуулсны дараа дахин оролдоно уу." : "Устгаж чадсангүй" },
      missing ? 501 : 500,
    );
  }
}
