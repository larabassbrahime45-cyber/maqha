import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";
import { restoreProductStock } from "@/lib/stock";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const ticketId = Number((await params).id);
  if (!Number.isInteger(ticketId) || ticketId <= 0) return badRequest("بطاقة غير صالحة");

  const body = (await request.json()) as { action?: "close" | "force_remove" };
  if (body.action !== "close" && body.action !== "force_remove") {
    return badRequest("إجراء غير معروف");
  }

  const ticket = await sql<{ id: number; status: string }>(
    `select id, status from tickets where id = $1`,
    [ticketId],
  );
  if (!ticket[0]) return json({ error: "البطاقة غير موجودة" }, 404);

  if (body.action === "close") {
    const pending = await sql<{ c: number }>(
      `select count(*)::int as c from ticket_items
       where ticket_id = $1 and status = 'pending'`,
      [ticketId],
    );
    if ((pending[0]?.c ?? 0) > 0) {
      return badRequest("لا يمكن إغلاق البطاقة وفيها طلبات لم تُدفع — احذفها من واجهة المالك");
    }

    await sql(
      `update tickets set status = 'closed', closed_at = now() where id = $1 and status = 'open'`,
      [ticketId],
    );
    return json({ ok: true });
  }

  // Owner-only force remove: cancel unpaid items (restore stock) and close the card.
  // Paid items stay for day-close totals.
  const pendingItems = await sql<{
    id: number;
    item_kind: string;
    product_id: number | null;
    shisha_type_id: number | null;
    quantity: number;
    stock_mode: string | null;
    yield_per_unit: number | null;
  }>(
    `select ti.id, ti.item_kind, ti.product_id, ti.shisha_type_id, ti.quantity,
            p.stock_mode, p.yield_per_unit::float8 as yield_per_unit
     from ticket_items ti
     left join products p on p.id = ti.product_id
     where ti.ticket_id = $1 and ti.status = 'pending'`,
    [ticketId],
  );

  for (const item of pendingItems) {
    if (item.item_kind === "product" && item.product_id) {
      await restoreProductStock(
        item.product_id,
        item.quantity,
        item.stock_mode ?? "exact",
        item.yield_per_unit ?? 1,
      );
    }
    if (item.item_kind === "shisha" && item.shisha_type_id) {
      const types = await sql<{ grams_per_serve: number }>(
        `select grams_per_serve::float8 as grams_per_serve from shisha_types where id = $1`,
        [item.shisha_type_id],
      );
      const grams = types[0]?.grams_per_serve ?? 20;
      await sql(`update shisha_types set kg_remaining = kg_remaining + $2 where id = $1`, [
        item.shisha_type_id,
        (grams * item.quantity) / 1000,
      ]);
    }
    await sql(`update ticket_items set status = 'cancelled', updated_at = now() where id = $1`, [
      item.id,
    ]);
  }

  await sql(`update tickets set status = 'closed', closed_at = now() where id = $1`, [ticketId]);
  return json({ ok: true, cancelled: pendingItems.length });
}
