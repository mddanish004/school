import "server-only";
import { createRealtime, rawSql } from "@neon/realtime/server";
import type { LiveAnnouncement } from "./types";

function databaseName(): string {
  if (!process.env.DATABASE_URL) return "neondb";
  try {
    return new URL(process.env.DATABASE_URL).pathname.replace(/^\//, "") || "neondb";
  } catch {
    return "neondb";
  }
}

export const realtime = createRealtime({
  secret: process.env.NEON_REALTIME_SECRET!,
  db: databaseName(),
});

export function announcementsQuery() {
  return rawSql<LiveAnnouncement>(
    `SELECT id, title, date, message, audience, important, posted_by, sent_to_parents, created_at::text AS created_at
     FROM announcements
     ORDER BY date DESC, created_at DESC
     LIMIT 10`
  );
}
