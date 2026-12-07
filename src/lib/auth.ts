import "server-only";
export function agentOk(req: Request) {
  const t = req.headers.get("x-room-token") || new URL(req.url).searchParams.get("token");
  return !!process.env.AGENT_TOKEN && t === process.env.AGENT_TOKEN;
}
export function adminOk(req: Request) {
  const p = req.headers.get("x-admin-pin");
  return !!process.env.ADMIN_PIN && p === process.env.ADMIN_PIN;
}
export const j = (data: unknown, status = 200) => Response.json(data, { status });
