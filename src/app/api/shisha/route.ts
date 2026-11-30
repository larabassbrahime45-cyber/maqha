import { sql } from "@/lib/db";
import { badRequest, json, requireViewer } from "@/lib/api-auth";
import type { ShishaType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const url = new URL(request.url);
  const all = url.searchParams.get("all") === "1";

  const rows = await sql<ShishaType>(
    all
      ? `select id, name, kg_remaining::float8 as kg_remaining,
                grams_per_serve::float8 as grams_per_serve, active
         from shisha_types order by name`
      : `select id, name, kg_remaining::float8 as kg_remaining,
                grams_per_serve::float8 as grams_per_serve, active
         from shisha_types where active = true order by name`,
  );

  const priceRows = await sql<{ value: string }>(
    `select value from settings where key = 'shisha_price'`,
  );
  const price = Number(priceRows[0]?.value ?? 100);

  return json({ types: rows, price: Number.isFinite(price) ? price : 100 });
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const body = (await request.json()) as {
    name?: string;
    kg?: number;
    grams_per_serve?: number;
  };

  const name = body.name?.trim();
  const kg = Number(body.kg ?? 0);
  const grams = Number(body.grams_per_serve ?? 20);

  if (!name || !Number.isFinite(kg) || kg < 0 || !Number.isFinite(grams) || grams <= 0) {
    return badRequest("بيانات الشيشة غير صحيحة");
  }

  const existing = await sql<ShishaType>(
    `select id, name, kg_remaining::float8 as kg_remaining,
            grams_per_serve::float8 as grams_per_serve, active
     from shisha_types where name = $1`,
    [name],
  );

  if (existing[0]) {
    const rows = await sql<ShishaType>(
      `update shisha_types
       set kg_remaining = kg_remaining + $2, active = true, grams_per_serve = $3
       where id = $1
       returning id, name, kg_remaining::float8 as kg_remaining,
                 grams_per_serve::float8 as grams_per_serve, active`,
      [existing[0].id, kg, grams],
    );
    return json(rows[0]);
  }

  const rows = await sql<ShishaType>(
    `insert into shisha_types (name, kg_remaining, grams_per_serve)
     values ($1, $2, $3)
     returning id, name, kg_remaining::float8 as kg_remaining,
               grams_per_serve::float8 as grams_per_serve, active`,
    [name, kg, grams],
  );
  return json(rows[0], 201);
}

export async function PATCH(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const body = (await request.json()) as {
    id?: number;
    add_kg?: number;
    set_kg?: number;
    grams_per_serve?: number;
    active?: boolean;
    price?: number;
  };

  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) return badRequest("سعر غير صالح");
    await sql(`insert into settings (key, value) values ('shisha_price', $1)
               on conflict (key) do update set value = excluded.value`, [String(price)]);
    return json({ price });
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return badRequest("معرّف غير صالح");

  const current = await sql<ShishaType>(
    `select id, name, kg_remaining::float8 as kg_remaining,
            grams_per_serve::float8 as grams_per_serve, active
     from shisha_types where id = $1`,
    [id],
  );
  if (!current[0]) return json({ error: "غير موجود" }, 404);

  let kg = current[0].kg_remaining;
  if (body.add_kg !== undefined) {
    const add = Number(body.add_kg);
    if (!Number.isFinite(add)) return badRequest("كمية غير صالحة");
    kg = kg + add;
  }
  if (body.set_kg !== undefined) {
    const set = Number(body.set_kg);
    if (!Number.isFinite(set) || set < 0) return badRequest("كمية غير صالحة");
    kg = set;
  }
  if (kg < 0) return badRequest("المخزون لا يمكن أن يكون سالباً");

  const grams =
    body.grams_per_serve !== undefined
      ? Number(body.grams_per_serve)
      : current[0].grams_per_serve;
  const active = body.active !== undefined ? Boolean(body.active) : current[0].active;

  if (!Number.isFinite(grams) || grams <= 0) return badRequest("جرامات الحصة غير صالحة");

  const rows = await sql<ShishaType>(
    `update shisha_types set kg_remaining = $2, grams_per_serve = $3, active = $4
     where id = $1
     returning id, name, kg_remaining::float8 as kg_remaining,
               grams_per_serve::float8 as grams_per_serve, active`,
    [id, kg, grams, active],
  );
  return json(rows[0]);
}
