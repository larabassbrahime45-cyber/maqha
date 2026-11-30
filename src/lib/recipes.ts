import { sql } from "@/lib/db";
import type { Product, RecipeLine } from "@/lib/types";

export async function getRecipe(menuProductId: number): Promise<RecipeLine[]> {
  return sql<RecipeLine>(
    `select r.id, r.menu_product_id, r.ingredient_id,
            r.amount_per_sale::float8 as amount_per_sale,
            p.name as ingredient_name,
            p.stock_mode as ingredient_stock_mode,
            p.yield_per_unit::float8 as ingredient_yield_per_unit,
            p.stock::float8 as ingredient_stock
     from product_recipes r
     join products p on p.id = r.ingredient_id
     where r.menu_product_id = $1
     order by p.name`,
    [menuProductId],
  );
}

export async function applyRecipeConsumption(menuProductId: number, saleQty: number, ticketItemId: number) {
  const lines = await getRecipe(menuProductId);
  for (const line of lines) {
    const amount = line.amount_per_sale * saleQty;
    await sql(`update products set stock = stock - $2 where id = $1`, [
      line.ingredient_id,
      amount,
    ]);
    await sql(
      `insert into ticket_item_consumptions (ticket_item_id, ingredient_id, amount)
       values ($1, $2, $3)`,
      [ticketItemId, line.ingredient_id, amount],
    );
  }
  return lines.length;
}

export async function restoreRecipeConsumption(ticketItemId: number) {
  const rows = await sql<{ ingredient_id: number; amount: number }>(
    `select ingredient_id, amount::float8 as amount
     from ticket_item_consumptions where ticket_item_id = $1`,
    [ticketItemId],
  );
  for (const row of rows) {
    await sql(`update products set stock = stock + $2 where id = $1`, [
      row.ingredient_id,
      row.amount,
    ]);
  }
  await sql(`delete from ticket_item_consumptions where ticket_item_id = $1`, [ticketItemId]);
}

export function suggestedAmount(ingredient: Product, servings = 1): number {
  if (ingredient.stock_mode === "estimated") {
    const yieldPer = Math.max(Number(ingredient.yield_per_unit) || 1, 0.0001);
    return servings / yieldPer;
  }
  return servings;
}
