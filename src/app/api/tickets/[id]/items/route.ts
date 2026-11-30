import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";
import { deductProductStock, getProduct, productSelect } from "@/lib/stock";
import type { TicketItem } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

async function insertItem(
  ticketId: number,
  kind: "product" | "shisha",
  productId: number | null,
  shishaId: number | null,
  name: string,
  unitPrice: number,
  quantity: number,
) {
  return sql<TicketItem>(
    `insert into ticket_items
       (ticket_id, item_kind, product_id, shisha_type_id, item_name, unit_price, quantity)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id, ticket_id, item_kind, product_id, shisha_type_id, item_name,
               unit_price::float8 as unit_price, quantity, status, created_at::text as created_at,
               day_close_id`,
    [ticketId, kind, productId, shishaId, name, unitPrice, quantity],
  );
}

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
    const product = await getProduct(productId);
    if (!product || !product.active) return badRequest("المنتج غير متاح");

    const main = await deductProductStock(product, quantity);
    if (!main.ok) return badRequest("المخزون غير كافٍ");

    const created: TicketItem[] = [];
    const mainRows = await insertItem(
      ticketId,
      "product",
      productId,
      null,
      product.name,
      product.price,
      quantity,
    );
    created.push(mainRows[0]);

    if (product.is_coffee) {
      const waters = await sql<Awaited<ReturnType<typeof getProduct>>>(
        `select ${productSelect} from products where is_water = true and active = true order by id limit 1`,
      );
      const water = waters[0];
      if (!water) {
        await sql(`update products set stock = stock + $2 where id = $1`, [productId, main.needed]);
        await sql(`delete from ticket_items where id = $1`, [mainRows[0].id]);
        return badRequest("لا توجد قنينة ماء مسجّلة كمنتج ماء");
      }
      const waterDeduct = await deductProductStock(water, quantity);
      if (!waterDeduct.ok) {
        await sql(`update products set stock = stock + $2 where id = $1`, [productId, main.needed]);
        await sql(`delete from ticket_items where id = $1`, [mainRows[0].id]);
        return badRequest("مخزون الماء غير كافٍ مع القهوة");
      }
      const waterRows = await insertItem(
        ticketId,
        "product",
        water.id,
        null,
        `${water.name} (مجاني مع القهوة)`,
        0,
        quantity,
      );
      created.push(waterRows[0]);
    }

    return json(created.length === 1 ? created[0] : created, 201);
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

    const rows = await insertItem(
      ticketId,
      "shisha",
      null,
      shishaId,
      `شيشة ${type.name}`,
      unitPrice,
      quantity,
    );
    return json(rows[0], 201);
  }

  return badRequest("نوع الطلب غير معروف");
}
