import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";
import type { DayClosePreview, DayCloseResult } from "@/lib/types";

export const dynamic = "force-dynamic";

async function preview(): Promise<DayClosePreview> {
  const items = await sql<{
    id: number;
    item_name: string;
    quantity: number;
    unit_price: number;
    total: number;
    worker_name: string;
    waiter_name: string;
  }>(
    `select ti.id, ti.item_name, ti.quantity,
            ti.unit_price::float8 as unit_price,
            (ti.unit_price * ti.quantity)::float8 as total,
            t.worker_name, t.waiter_name
     from ticket_items ti
     join tickets t on t.id = ti.ticket_id
     where ti.status = 'paid' and ti.day_close_id is null
     order by ti.created_at`,
  );

  const pending = await sql<{ total: number; count: number }>(
    `select coalesce(sum(unit_price * quantity), 0)::float8 as total,
            count(*)::int as count
     from ticket_items where status = 'pending' and day_close_id is null`,
  );
  const openTickets = await sql<{ c: number }>(
    `select count(*)::int as c from tickets where status = 'open'`,
  );

  const paid_total = items.reduce((s, i) => s + i.total, 0);
  return {
    paid_total,
    paid_count: items.length,
    pending_total: pending[0]?.total ?? 0,
    pending_count: pending[0]?.count ?? 0,
    open_tickets: openTickets[0]?.c ?? 0,
    items,
  };
}

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  return json(await preview());
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const body = (await request.json()) as {
    worker_name?: string;
    cash_declared?: number | null;
  };
  const workerName =
    body.worker_name?.trim() ||
    ("email" in identity ? identity.email : "") ||
    "worker";
  const cash =
    body.cash_declared === null || body.cash_declared === undefined
      ? null
      : Number(body.cash_declared);
  if (cash !== null && (!Number.isFinite(cash) || cash < 0)) {
    return badRequest("مبلغ النقد غير صالح");
  }

  const data = await preview();
  if (data.paid_count === 0 && data.pending_count === 0) {
    return badRequest("لا توجد مبيعات لقفلها");
  }

  const shortage = cash === null ? 0 : Math.max(0, data.paid_total - cash);
  const now = new Date();
  const lines = [
    "=== تقرير قفل الحسابية / Clôture de caisse ===",
    `التاريخ / Date: ${now.toISOString()}`,
    `العامل / Employé: ${workerName}`,
    `المدفوع / Payé: ${data.paid_total.toFixed(2)} (${data.paid_count})`,
    `معلّق / En attente: ${data.pending_total.toFixed(2)} (${data.pending_count})`,
    `النقد المستلم / Espèces: ${cash === null ? "-" : cash.toFixed(2)}`,
    `النقص / Manque: ${shortage.toFixed(2)}`,
    "",
    "--- التفاصيل / Détail ---",
    ...data.items.map(
      (i) =>
        `${i.item_name} x${i.quantity} = ${i.total.toFixed(2)} | ${i.waiter_name} / ${i.worker_name}`,
    ),
  ];
  if (shortage > 0) {
    lines.push("", `*** نقص في الصندوق / Manque de caisse: ${shortage.toFixed(2)} ***`);
  }
  const report_text = lines.join("\n");

  const closed = await sql<{ id: number; closed_at: string }>(
    `insert into day_closes
       (worker_name, paid_total, paid_count, pending_total, pending_count, cash_declared, shortage, report_text)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     returning id, closed_at::text as closed_at`,
    [
      workerName,
      data.paid_total,
      data.paid_count,
      data.pending_total,
      data.pending_count,
      cash,
      shortage,
      report_text,
    ],
  );
  const closeId = closed[0].id;

  await sql(
    `update ticket_items set day_close_id = $1
     where status = 'paid' and day_close_id is null`,
    [closeId],
  );

  await sql(
    `update tickets set status = 'closed', closed_at = now()
     where status = 'open'
       and not exists (
         select 1 from ticket_items ti
         where ti.ticket_id = tickets.id and ti.status = 'pending'
       )`,
  );

  const result: DayCloseResult = {
    ...data,
    id: closeId,
    shortage,
    cash_declared: cash,
    report_text,
    closed_at: closed[0].closed_at,
  };
  return json(result, 201);
}
