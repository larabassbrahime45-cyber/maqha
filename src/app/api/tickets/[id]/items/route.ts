import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";
import type { TicketItem } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const ticketId = Number((await params).id);
  if (!Number.isInteger(ticketId) || ticketId <= 0) return badRequest("بطاقة غير صالحة");

  const ticket = await sql<{ id: number; status: string }>(
    `select id, status from tickets where id = $1`,
    [ticketId],
  );
  if (!ticket[0]) return json({ error: "البطاقة غير موجودة" }, 404);
  if (ticket[0].status !== "open") return badRequest("البطاقة مغلقة");

  const body = (await request.json()) as {
    kind?: "product" | "shisha";
    product_id?: number;
    shisha_type_id?: number;
    quantity?: number;
  };

  const quantity = Number(body.quantity ?? 1);
  if (!Number.isInteger(quantity) || quantity <= 0) return badRequest("الكمية غير صالحة");

  if (body.kind === "product") {
    const productId = Number(body.product_id);
    const products = await sql<{
      id: number;
      name: string;
      price: number;
      stock: number;
      active: boolean;
    }>(
      `select id, name, price::float8 as price, stock::float8 as stock, active
       from products where id = $1`,
      [productId],
    );
    const product = products[0];
    if (!product || !product.active) return badRequest("المنتج غير متاح");
    if (product.stock < quantity) return badRequest("المخزون غير كافٍ");

    await sql(`update products set stock = stock - $2 where id = $1`, [productId, quantity]);

    const rows = await sql<TicketItem>(
      `insert into ticket_items
         (ticket_id, item_kind, product_id, item_name, unit_price, quantity)
       values ($1, 'product', $2, $3, $4, $5)
       returning id, ticket_id, item_kind, product_id, shisha_type_id, item_name,
                 unit_price::float8 as unit_price, quantity, status, created_at::text as created_at`,
      [ticketId, productId, product.name, product.price, quantity],
    );
    return json(rows[0], 201);
  }

  if (body.kind === "shisha") {
    const shishaId = Number(body.shisha_type_id);
    const types = await sql<{
      id: number;
      name: string;
      kg_remaining: number;
      grams_per_serve: number;
      active: boolean;
    }>(
      `select id, name, kg_remaining::float8 as kg_remaining,
              grams_per_serve::float8 as grams_per_serve, active
       from shisha_types where id = $1`,
      [shishaId],
    );
    const type = types[0];
    if (!type || !type.active) return badRequest("نوع الشيشة غير متاح");

    const neededKg = (type.grams_per_serve * quantity) / 1000;
    if (type.kg_remaining < neededKg) {
      return badRequest("كمية التبغ المتبقية غير كافية");
    }

    const priceRows = await sql<{ value: string }>(
      `select value from settings where key = 'shisha_price'`,
    );
    const unitPrice = Number(priceRows[0]?.value ?? 100);

    await sql(`update shisha_types set kg_remaining = kg_remaining - $2 where id = $1`, [
      shishaId,
      neededKg,
    ]);

    const rows = await sql<TicketItem>(
      `insert into ticket_items
         (ticket_id, item_kind, shisha_type_id, item_name, unit_price, quantity)
       values ($1, 'shisha', $2, $3, $4, $5)
       returning id, ticket_id, item_kind, product_id, shisha_type_id, item_name,
                 unit_price::float8 as unit_price, quantity, status, created_at::text as created_at`,
      [ticketId, shishaId, `شيشة ${type.name}`, unitPrice, quantity],
    );
    return json(rows[0], 201);
  }

  return badRequest("نوع الطلب غير معروف");
}
