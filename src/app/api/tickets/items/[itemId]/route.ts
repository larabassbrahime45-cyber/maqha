import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";
import { restoreRecipeConsumption } from "@/lib/recipes";
import { restoreProductStock } from "@/lib/stock";
import type { TicketItem } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ itemId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const itemId = Number((await params).itemId);
  if (!Number.isInteger(itemId) || itemId <= 0) return badRequest("طلب غير صالح");

  const body = (await request.json()) as { action?: "pay" | "cancel" };
  if (body.action !== "pay" && body.action !== "cancel") {
    return badRequest("إجراء غير معروف");
  }

  const items = await sql<
    TicketItem & {
      ticket_status: string;
      stock_mode: string | null;
      yield_per_unit: number | null;
    }
  >(
    `select ti.id, ti.ticket_id, ti.item_kind, ti.product_id, ti.shisha_type_id, ti.item_name,
            ti.unit_price::float8 as unit_price, ti.quantity, ti.status,
            ti.created_at::text as created_at, ti.day_close_id, t.status as ticket_status,
            p.stock_mode, p.yield_per_unit::float8 as yield_per_unit
     from ticket_items ti
     join tickets t on t.id = ti.ticket_id
     left join products p on p.id = ti.product_id
     where ti.id = $1`,
    [itemId],
  );
  const item = items[0];
  if (!item) return json({ error: "الطلب غير موجود" }, 404);
  if (item.ticket_status !== "open") return badRequest("البطاقة مغلقة");
  if (item.status !== "pending") return badRequest("الطلب ليس قيد الانتظار");

  const nextStatus = body.action === "pay" ? "paid" : "cancelled";

  if (body.action === "cancel") {
    if (item.item_kind === "product" && item.product_id) {
      await restoreProductStock(
        item.product_id,
        item.quantity,
        item.stock_mode ?? "exact",
        item.yield_per_unit ?? 1,
      );
      await restoreRecipeConsumption(item.id);
    }
    if (item.item_kind === "shisha" && item.shisha_type_id) {
      const types = await sql<{ grams_per_serve: number }>(
        `select grams_per_serve::float8 as grams_per_serve from shisha_types where id = $1`,
        [item.shisha_type_id],
      );
      const grams = types[0]?.grams_per_serve ?? 20;
      const restoreKg = (grams * item.quantity) / 1000;
      await sql(`update shisha_types set kg_remaining = kg_remaining + $2 where id = $1`, [
        item.shisha_type_id,
        restoreKg,
      ]);
    }
  }

  const rows = await sql<TicketItem>(
    `update ticket_items set status = $2, updated_at = now() where id = $1
     returning id, ticket_id, item_kind, product_id, shisha_type_id, item_name,
               unit_price::float8 as unit_price, quantity, status, created_at::text as created_at,
               day_close_id`,
    [itemId, nextStatus],
  );

  const pending = await sql<{ c: number }>(
    `select count(*)::int as c from ticket_items
     where ticket_id = $1 and status = 'pending'`,
    [item.ticket_id],
  );

  // When every order is settled (all paid, or paid+cancelled with nothing pending),
  // remove the card from the sales floor immediately.
  if ((pending[0]?.c ?? 0) === 0) {
    const anyItems = await sql<{ c: number }>(
      `select count(*)::int as c from ticket_items where ticket_id = $1`,
      [item.ticket_id],
    );
    if ((anyItems[0]?.c ?? 0) > 0) {
      await sql(`update tickets set status = 'closed', closed_at = now() where id = $1`, [
        item.ticket_id,
      ]);
    }
  }

  return json({ ...rows[0], ticket_closed: (pending[0]?.c ?? 0) === 0 });
}
