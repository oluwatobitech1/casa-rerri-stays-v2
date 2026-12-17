import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;

declare global {
  var __crsDb: { pool: Pool; db: DB } | undefined;
}

function create() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  const pool = new Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    ssl: process.env.DATABASE_SSL === "require" ? { rejectUnauthorized: true } : undefined,
  });
  return { pool, db: drizzle(pool, { schema }) };
}

/** One pool per process (survives dev hot-reload). */
export function getDb(): DB {
  globalThis.__crsDb ??= create();
  return globalThis.__crsDb.db;
}

export const db = new Proxy({} as DB, { get: (_, p) => Reflect.get(getDb(), p) });
export { schema };
