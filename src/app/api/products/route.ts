import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";
import type { Product } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const url = new URL(request.url);
  const all = url.searchParams.get("all") === "1";

  const rows = await sql<Product>(
    all
      ? `select id, name, price::float8 as price, stock::float8 as stock, category, active
         from products order by category, name`
      : `select id, name, price::float8 as price, stock::float8 as stock, category, active
         from products where active = true order by category, name`,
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
  };

  const name = body.name?.trim();
  const price = Number(body.price);
  const stock = Number(body.stock ?? 0);
  const category = (body.category?.trim() || "مطبخ");

  if (!name || !Number.isFinite(price) || price < 0 || !Number.isFinite(stock)) {
    return badRequest("بيانات المنتج غير صحيحة");
  }

  const rows = await sql<Product>(
    `insert into products (name, price, stock, category)
     values ($1, $2, $3, $4)
     returning id, name, price::float8 as price, stock::float8 as stock, category, active`,
    [name, price, stock, category],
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
  };

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return badRequest("معرّف غير صالح");

  const current = await sql<Product>(
    `select id, name, price::float8 as price, stock::float8 as stock, category, active
     from products where id = $1`,
    [id],
  );
  if (!current[0]) return json({ error: "غير موجود" }, 404);

  const name = body.name?.trim() ?? current[0].name;
  const price = body.price !== undefined ? Number(body.price) : current[0].price;
  const stock = body.stock !== undefined ? Number(body.stock) : current[0].stock;
  const category = body.category?.trim() || current[0].category;
  const active = body.active !== undefined ? Boolean(body.active) : current[0].active;

  if (!name || !Number.isFinite(price) || price < 0 || !Number.isFinite(stock)) {
    return badRequest("بيانات المنتج غير صحيحة");
  }

  const rows = await sql<Product>(
    `update products set name = $2, price = $3, stock = $4, category = $5, active = $6
     where id = $1
     returning id, name, price::float8 as price, stock::float8 as stock, category, active`,
    [id, name, price, stock, category, active],
  );
  return json(rows[0]);
}
