import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const schoolName = String(body.school_name || "").trim();
    if (!schoolName) {
      return NextResponse.json({ status: "error", message: "School name is required." }, { status: 400 });
    }
    const gradeScale = Array.isArray(body.grade_scale) ? body.grade_scale : [];
    await sql`UPDATE settings SET
      school_name = ${schoolName},
      logo = ${String(body.logo || "")},
      address = ${String(body.address || "")},
      phone = ${String(body.phone || "")},
      email = ${String(body.email || "")},
      affiliation_board = ${String(body.affiliation_board || "CBSE")},
      udise_code = ${String(body.udise_code || "")},
      current_academic_year = ${String(body.current_academic_year || "2026-27")},
      academic_year_start_month = ${Number(body.academic_year_start_month) || 4},
      whatsapp_country_code = ${String(body.whatsapp_country_code || "91")},
      language = ${String(body.language || "English")},
      receipt_prefix = ${String(body.receipt_prefix || "REC-")},
      receipt_next_number = ${Number(body.receipt_next_number) || 1},
      grade_scale = ${JSON.stringify(gradeScale)}::jsonb,
      whatsapp_template_absence = ${String(body.whatsapp_template_absence || "")},
      whatsapp_template_receipt = ${String(body.whatsapp_template_receipt || "")},
      whatsapp_template_reminder = ${String(body.whatsapp_template_reminder || "")},
      whatsapp_template_announcement = ${String(body.whatsapp_template_announcement || "")},
      updated_at = now()
      WHERE id = 1`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "An error occurred while saving." }, { status: 500 });
  }
}
