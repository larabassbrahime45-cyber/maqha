import { sql } from "@/lib/db";
import { json, requireViewer } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const paid = await sql<{ total: number; count: number }>(
    `select coalesce(sum(unit_price * quantity), 0)::float8 as total,
            count(*)::int as count
     from ticket_items where status = 'paid' and day_close_id is null`,
  );
  const pending = await sql<{ total: number; count: number }>(
    `select coalesce(sum(unit_price * quantity), 0)::float8 as total,
            count(*)::int as count
     from ticket_items where status = 'pending'`,
  );
  const openTickets = await sql<{ c: number }>(
    `select count(*)::int as c from tickets where status = 'open'`,
  );

  return json({
    paid_total: paid[0]?.total ?? 0,
    paid_count: paid[0]?.count ?? 0,
    pending_total: pending[0]?.total ?? 0,
    pending_count: pending[0]?.count ?? 0,
    open_tickets: openTickets[0]?.c ?? 0,
  });
}
