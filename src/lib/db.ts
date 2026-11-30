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
  await seedIfEmpty(db);
  return db;
}

async function seedIfEmpty(db: PGlite) {
  const rows = await db.query<{ c: number }>("select count(*)::int as c from products");
  if ((rows.rows[0]?.c ?? 0) > 0) return;

  await db.exec(`
    insert into products (name, price, stock, category) values
      ('قهوة تركي', 30, 100, 'مشروبات'),
      ('كابتشينو', 45, 100, 'مشروبات'),
      ('شاي', 20, 100, 'مشروبات'),
      ('عصير برتقال', 35, 50, 'مشروبات'),
      ('كرواسون', 40, 30, 'مطبخ'),
      ('ساندويتش جبن', 55, 25, 'مطبخ'),
      ('كعكة يوم', 50, 20, 'مطبخ');

    insert into shisha_types (name, kg_remaining, grams_per_serve) values
      ('تفاح', 2.000, 20),
      ('عنب', 1.500, 20),
      ('نعناع', 1.000, 20),
      ('بلو ميست', 0.800, 20);
  `);
}
