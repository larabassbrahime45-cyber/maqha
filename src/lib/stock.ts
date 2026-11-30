import { sql } from "@/lib/db";
import { stockDeduction, servingsLeft } from "@/lib/db";
import type { Product } from "@/lib/types";

export const productSelect = `id, name, price::float8 as price, stock::float8 as stock, category, active,
  stock_mode, yield_per_unit::float8 as yield_per_unit, is_coffee, is_water, product_role`;

export async function getProduct(id: number): Promise<Product | undefined> {
  const rows = await sql<Product>(`select ${productSelect} from products where id = $1`, [id]);
  return rows[0];
}

/** Always records the deduction, even when stock goes negative. Never blocks a sale. */
export async function deductProductStock(product: Product, quantity: number) {
  const needed = stockDeduction(product, quantity);
  await sql(`update products set stock = stock - $2 where id = $1`, [product.id, needed]);
  return { ok: true as const, needed };
}

export async function restoreProductStock(
  productId: number,
  quantity: number,
  mode: string,
  yieldPer: number,
) {
  const restore =
    mode === "estimated" ? quantity / Math.max(Number(yieldPer) || 1, 0.0001) : quantity;
  await sql(`update products set stock = stock + $2 where id = $1`, [productId, restore]);
}

export { servingsLeft, stockDeduction };
