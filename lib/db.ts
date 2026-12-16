import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL is not set: add it to .env.local");
}

// The Neon serverless driver talks to Postgres over HTTP. Every query opens a
// fresh connection, so it is safe in serverless environments and local dev.
export const sql = neon(
  process.env.DATABASE_URL ||
    "postgresql://user:password@localhost:5432/vidyamanage"
);

export function num(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function str(value: unknown, fallback = ""): string {
  return value === null || value === undefined ? fallback : String(value);
}
