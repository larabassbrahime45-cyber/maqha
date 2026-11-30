import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";
import type { Ticket, TicketItem, TicketWithItems } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadOpenTickets(): Promise<TicketWithItems[]> {
  const tickets = await sql<Ticket>(
    `select id, waiter_name, ticket_type, worker_name, status, created_at::text as created_at
     from tickets where status = 'open'
     order by case when ticket_type = 'external' then 0 else 1 end, created_at`,
  );

  if (tickets.length === 0) return [];

  const ids = tickets.map((t) => t.id);
  const items = await sql<TicketItem>(
    `select id, ticket_id, item_kind, product_id, shisha_type_id, item_name,
            unit_price::float8 as unit_price, quantity, status, created_at::text as created_at,
            day_close_id
     from ticket_items
     where ticket_id = any($1::int[])
     order by created_at`,
    [ids],
  );

  return tickets.map((ticket) => {
    const ticketItems = items.filter((i) => i.ticket_id === ticket.id);
    const pending_total = ticketItems
      .filter((i) => i.status === "pending")
      .reduce((sum, i) => sum + i.unit_price * i.quantity, 0);
    const paid_total = ticketItems
      .filter((i) => i.status === "paid")
      .reduce((sum, i) => sum + i.unit_price * i.quantity, 0);
    return { ...ticket, items: ticketItems, pending_total, paid_total };
  });
}

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  return json(await loadOpenTickets());
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const body = (await request.json()) as {
    waiter_name?: string;
    ticket_type?: "waiter" | "external";
    worker_name?: string;
  };

  const ticketType = body.ticket_type === "external" ? "external" : "waiter";
  const waiterName =
    ticketType === "external"
      ? "طلبات خارجية"
      : (body.waiter_name?.trim() || "");
  const workerName = body.worker_name?.trim() || "";

  if (ticketType === "waiter" && !waiterName) {
    return badRequest("اسم النادل مطلوب");
  }

  if (ticketType === "external") {
    const existing = await sql<{ id: number }>(
      `select id from tickets where status = 'open' and ticket_type = 'external' limit 1`,
    );
    if (existing[0]) {
      return json({ id: existing[0].id, reused: true });
    }
  }

  const rows = await sql<Ticket>(
    `insert into tickets (waiter_name, ticket_type, worker_name)
     values ($1, $2, $3)
     returning id, waiter_name, ticket_type, worker_name, status, created_at::text as created_at`,
    [waiterName, ticketType, workerName],
  );
  return json(rows[0], 201);
}
