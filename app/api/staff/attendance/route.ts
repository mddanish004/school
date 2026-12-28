import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import type { StaffAttendanceRecord } from "@/lib/types";

const ALLOWED_STATUSES = ["Present", "Absent", "Half Day", "Leave"];

function normalizeStatus(value: unknown): string {
  const status = String(value || "").trim();
  if (status.toLowerCase() === "half-day" || status.toLowerCase() === "half day") {
    return "Half Day";
  }
  return ALLOWED_STATUSES.includes(status) ? status : "Present";
}

function mapStaffAttendance(r: Record<string, unknown>): StaffAttendanceRecord {
  return {
    id: String(r.id),
    staff_id: String(r.staff_id),
    staff_name: String(r.staff_name || ""),
    date: String(r.date || ""),
    status: String(r.status || "Present"),
    remarks: String(r.remarks || ""),
    marked_by: String(r.marked_by || ""),
    created_at:
      r.created_at instanceof Date
        ? r.created_at.toISOString()
        : String(r.created_at || ""),
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      date?: string;
      records?: {
        staff_id?: string;
        staff_name?: string;
        status?: string;
        remarks?: string;
      }[];
    };
    const date = String(body.date || "").slice(0, 10);
    const records = Array.isArray(body.records) ? body.records : [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { status: "error", message: "Select a valid attendance date." },
        { status: 400 }
      );
    }
    let markedBy = "";
    try {
      const { data } = await auth.getSession();
      markedBy = data?.user?.name || data?.user?.email || "";
    } catch {
      markedBy = "";
    }

    const staffRows = await sql`SELECT id, name FROM staff`;
    const staffNames = new Map(
      staffRows.map((r) => {
        const row = r as Record<string, unknown>;
        return [String(row.id), String(row.name || "")];
      })
    );

    const saved: StaffAttendanceRecord[] = [];
    for (const rec of records) {
      const staffId = String(rec.staff_id || "");
      if (!staffId || !staffNames.has(staffId)) continue;
      const status = normalizeStatus(rec.status);
      const remarks = String(rec.remarks || "");
      const staffName = staffNames.get(staffId) || String(rec.staff_name || "");
      const rows = await sql`
        INSERT INTO staff_attendance (
          id, staff_id, staff_name, date, status, remarks, marked_by
        ) VALUES (
          gen_random_uuid()::text, ${staffId}, ${staffName}, ${date}, ${status},
          ${remarks}, ${markedBy}
        )
        ON CONFLICT (staff_id, date) DO UPDATE SET
          staff_name = EXCLUDED.staff_name,
          status = EXCLUDED.status,
          remarks = EXCLUDED.remarks,
          marked_by = EXCLUDED.marked_by,
          updated_at = now()
        RETURNING *
      `;
      if (rows.length) {
        saved.push(mapStaffAttendance(rows[0] as Record<string, unknown>));
      }
    }
    return NextResponse.json({ status: "success", records: saved });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { status: "error", message: "Could not save staff attendance." },
      { status: 500 }
    );
  }
}
