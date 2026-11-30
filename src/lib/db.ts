import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
let pool: pg.Pool | undefined;
let local: Promise<PGlite> | undefined;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await pool.query(text, params)).rows as T[];
  }
  local ??= startLocal().catch((error: unknown) => {
    local = undefined;
    throw error;
  });
  return (await (await local).query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite();
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}

export function stockDeduction(product: {
  stock_mode: string;
  yield_per_unit: number;
}, quantity: number): number {
  if (product.stock_mode === "estimated") {
    const yieldPer = Math.max(Number(product.yield_per_unit) || 1, 0.0001);
    return quantity / yieldPer;
  }
  return quantity;
}

export function servingsLeft(product: {
  stock: number;
  stock_mode: string;
  yield_per_unit: number;
}): number {
  if (product.stock_mode === "estimated") {
    return product.stock * Math.max(Number(product.yield_per_unit) || 1, 0);
  }
  return product.stock;
}
