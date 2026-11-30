import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const ticketId = Number((await params).id);
  if (!Number.isInteger(ticketId) || ticketId <= 0) return badRequest("بطاقة غير صالحة");

  const body = (await request.json()) as { action?: "close" };
  if (body.action !== "close") return badRequest("إجراء غير معروف");

  const pending = await sql<{ c: number }>(
    `select count(*)::int as c from ticket_items
     where ticket_id = $1 and status = 'pending'`,
    [ticketId],
  );
  if ((pending[0]?.c ?? 0) > 0) {
    return badRequest("لا يمكن إغلاق البطاقة وفيها طلبات لم تُدفع");
  }

  await sql(
    `update tickets set status = 'closed', closed_at = now() where id = $1 and status = 'open'`,
    [ticketId],
  );
  return json({ ok: true });
}
