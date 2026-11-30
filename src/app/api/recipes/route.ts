import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";
import { getRecipe } from "@/lib/recipes";
import { getProduct } from "@/lib/stock";
import type { RecipeLine } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const menuId = Number(new URL(request.url).searchParams.get("menu_id"));
  if (!Number.isInteger(menuId) || menuId <= 0) return badRequest("معرّف الصنف مطلوب");

  const menu = await getProduct(menuId);
  if (!menu || menu.product_role !== "menu") return badRequest("صنف البيع غير موجود");

  return json({ menu_id: menuId, lines: await getRecipe(menuId) });
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const body = (await request.json()) as {
    menu_product_id?: number;
    ingredient_id?: number;
    amount_per_sale?: number;
    servings?: number;
  };

  const menuId = Number(body.menu_product_id);
  const ingredientId = Number(body.ingredient_id);
  if (!Number.isInteger(menuId) || menuId <= 0) return badRequest("صنف البيع غير صالح");
  if (!Number.isInteger(ingredientId) || ingredientId <= 0) {
    return badRequest("المادة غير صالحة");
  }

  const menu = await getProduct(menuId);
  const ingredient = await getProduct(ingredientId);
  if (!menu || menu.product_role !== "menu") return badRequest("صنف البيع غير موجود");
  if (!ingredient || ingredient.product_role !== "ingredient") {
    return badRequest("اختر مادة من المخزون فقط");
  }
  if (menuId === ingredientId) return badRequest("لا يمكن ربط الصنف بنفسه");

  let amount = Number(body.amount_per_sale);
  if (!Number.isFinite(amount) || amount <= 0) {
    const servings = Number(body.servings ?? 1);
    if (!Number.isFinite(servings) || servings <= 0) return badRequest("الكمية غير صالحة");
    amount =
      ingredient.stock_mode === "estimated"
        ? servings / Math.max(ingredient.yield_per_unit, 0.0001)
        : servings;
  }

  const rows = await sql<RecipeLine>(
    `insert into product_recipes (menu_product_id, ingredient_id, amount_per_sale)
     values ($1, $2, $3)
     on conflict (menu_product_id, ingredient_id)
     do update set amount_per_sale = excluded.amount_per_sale
     returning id, menu_product_id, ingredient_id, amount_per_sale::float8 as amount_per_sale`,
    [menuId, ingredientId, amount],
  );

  const lines = await getRecipe(menuId);
  return json({ line: rows[0], lines }, 201);
}

export async function DELETE(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return badRequest("معرّف غير صالح");

  const existing = await sql<{ menu_product_id: number }>(
    `delete from product_recipes where id = $1 returning menu_product_id`,
    [id],
  );
  if (!existing[0]) return json({ error: "غير موجود" }, 404);
  return json({ ok: true, lines: await getRecipe(existing[0].menu_product_id) });
}
