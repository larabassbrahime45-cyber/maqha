import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";
import { productSelect } from "@/lib/stock";
import type { Product, StockMode } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const url = new URL(request.url);
  const all = url.searchParams.get("all") === "1";

  const rows = await sql<Product>(
    all
      ? `select ${productSelect} from products order by category, name`
      : `select ${productSelect} from products where active = true order by category, name`,
  );
  return json(rows);
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const body = (await request.json()) as {
    name?: string;
    price?: number;
    stock?: number;
    category?: string;
    stock_mode?: StockMode;
    yield_per_unit?: number;
    is_coffee?: boolean;
    is_water?: boolean;
  };

  const name = body.name?.trim();
  const price = Number(body.price);
  const stock = Number(body.stock ?? 0);
  const category = body.category?.trim() || "مطبخ";
  const stockMode: StockMode = body.stock_mode === "estimated" ? "estimated" : "exact";
  const yieldPer = stockMode === "estimated" ? Number(body.yield_per_unit ?? 1) : 1;
  const isCoffee = Boolean(body.is_coffee);
  const isWater = Boolean(body.is_water);

  if (
    !name ||
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isFinite(stock) ||
    stock < 0 ||
    !Number.isFinite(yieldPer) ||
    yieldPer <= 0
  ) {
    return badRequest("بيانات المنتج غير صحيحة");
  }

  if (isCoffee && isWater) return badRequest("المنتج لا يمكن أن يكون قهوة وماء معاً");

  const rows = await sql<Product>(
    `insert into products (name, price, stock, category, stock_mode, yield_per_unit, is_coffee, is_water)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     returning ${productSelect}`,
    [name, price, stock, category, stockMode, yieldPer, isCoffee, isWater],
  );
  return json(rows[0], 201);
}

export async function PATCH(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const body = (await request.json()) as {
    id?: number;
    name?: string;
    price?: number;
    stock?: number;
    category?: string;
    active?: boolean;
    stock_mode?: StockMode;
    yield_per_unit?: number;
    is_coffee?: boolean;
    is_water?: boolean;
  };

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return badRequest("معرّف غير صالح");

  const current = await sql<Product>(`select ${productSelect} from products where id = $1`, [id]);
  if (!current[0]) return json({ error: "غير موجود" }, 404);

  const name = body.name?.trim() ?? current[0].name;
  const price = body.price !== undefined ? Number(body.price) : current[0].price;
  const stock = body.stock !== undefined ? Number(body.stock) : current[0].stock;
  const category = body.category?.trim() || current[0].category;
  const active = body.active !== undefined ? Boolean(body.active) : current[0].active;
  const stockMode: StockMode =
    body.stock_mode === "estimated" || body.stock_mode === "exact"
      ? body.stock_mode
      : current[0].stock_mode;
  const yieldPer =
    body.yield_per_unit !== undefined
      ? Number(body.yield_per_unit)
      : stockMode === "estimated"
        ? current[0].yield_per_unit
        : 1;
  const isCoffee =
    body.is_coffee !== undefined ? Boolean(body.is_coffee) : current[0].is_coffee;
  const isWater = body.is_water !== undefined ? Boolean(body.is_water) : current[0].is_water;

  if (
    !name ||
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isFinite(stock) ||
    !Number.isFinite(yieldPer) ||
    yieldPer <= 0
  ) {
    return badRequest("بيانات المنتج غير صحيحة");
  }
  if (isCoffee && isWater) return badRequest("المنتج لا يمكن أن يكون قهوة وماء معاً");

  const rows = await sql<Product>(
    `update products
     set name = $2, price = $3, stock = $4, category = $5, active = $6,
         stock_mode = $7, yield_per_unit = $8, is_coffee = $9, is_water = $10
     where id = $1
     returning ${productSelect}`,
    [id, name, price, stock, category, active, stockMode, yieldPer, isCoffee, isWater],
  );
  return json(rows[0]);
}

export async function DELETE(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const url = new URL(request.url);
  const scope = url.searchParams.get("scope");
  if (scope !== "catalog") return badRequest("حدد scope=catalog لمسح المنتجات والشيشة");

  await sql(`delete from ticket_items`);
  await sql(`delete from tickets`);
  await sql(`delete from products`);
  await sql(`delete from shisha_types`);
  return json({ ok: true });
}
