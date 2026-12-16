import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const existing = await sql`SELECT id FROM students WHERE id = ${id}`;
    if (!existing.length) {
      return NextResponse.json({ status: "error", message: "Student not found." }, { status: 404 });
    }
    if (body.opening_dues !== undefined) {
      const val = Number(body.opening_dues);
      if (!Number.isFinite(val) || val < 0) {
        return NextResponse.json({ status: "error", message: "Opening dues cannot be negative." }, { status: 400 });
      }
      await sql`UPDATE students SET opening_dues = ${val}, updated_at = now() WHERE id = ${id}`;
    }
    if (body.monthly_tuition_fee !== undefined) {
      const raw = body.monthly_tuition_fee;
      const val =
        raw === null || raw === undefined || String(raw).trim() === ""
          ? null
          : Number(raw);
      if (val !== null && (!Number.isFinite(val) || val < 0)) {
        return NextResponse.json({ status: "error", message: "Enter a valid tuition fee." }, { status: 400 });
      }
      await sql`UPDATE students SET monthly_tuition_fee = ${val}, updated_at = now() WHERE id = ${id}`;
    }
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Failed to save." }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const existing = await sql`SELECT id FROM students WHERE id = ${id}`;
    if (!existing.length) {
      return NextResponse.json({ status: "error", message: "Student not found." }, { status: 404 });
    }
    const phoneRaw = String(body.parent_phone || "").replace(/\D/g, "");
    const errors: string[] = [];
    if (!String(body.name || "").trim()) errors.push("Student name is required.");
    if (!String(body.class_name || "").trim() || !String(body.section || "").trim())
      errors.push("Pick a class and section.");
    if (phoneRaw.length < 10) errors.push("Enter a 10-digit parent phone number.");
    const admission = String(body.admission_number || "").trim();
    if (admission) {
      const dup = await sql`
        SELECT id FROM students WHERE admission_number = ${admission} AND id <> ${id} LIMIT 1
      `;
      if (dup.length) errors.push(`Admission number ${admission} is already used.`);
    }
    if (errors.length) {
      return NextResponse.json({ status: "error", message: errors.join(" ") }, { status: 400 });
    }
    const father = String(body.father_name || "").trim();
    const mother = String(body.mother_name || "").trim();
    const parentName = father || mother;
    const monthly =
      body.monthly_tuition_fee === null ||
      body.monthly_tuition_fee === undefined ||
      String(body.monthly_tuition_fee).trim() === ""
        ? null
        : Number(body.monthly_tuition_fee);
    const genderRaw = String(body.gender || "").trim();
    const gender =
      genderRaw.toLowerCase() === "female" || genderRaw.toLowerCase() === "girl"
        ? "Female"
        : genderRaw.toLowerCase() === "male" || genderRaw.toLowerCase() === "boy"
        ? "Male"
        : genderRaw;

    await sql`UPDATE students SET
      admission_number = ${admission},
      name = ${String(body.name || "").trim()},
      class_name = ${String(body.class_name || "")},
      section = ${String(body.section || "")},
      roll_no = ${String(body.roll_no || "").trim()},
      status = ${String(body.status || "Active")},
      father_name = ${father},
      mother_name = ${mother},
      parent_name = ${parentName},
      parent_phone = ${phoneRaw.slice(-10)},
      secondary_phone = ${String(body.secondary_phone || "").replace(/\D/g, "")},
      parent_email = ${String(body.parent_email || "").trim()},
      date_of_birth = ${String(body.date_of_birth || "")},
      gender = ${gender},
      blood_group = ${String(body.blood_group || "")},
      admission_date = ${String(body.admission_date || "")},
      previous_school = ${String(body.previous_school || "")},
      address = ${String(body.address || "")},
      opening_dues = ${Number(body.opening_dues) || 0},
      monthly_tuition_fee = ${monthly},
      transportation_opt_in = ${String(body.transportation_opt_in || "No") === "Yes" ? "Yes" : "No"},
      transportation_fee = ${Number(body.transportation_fee) || 0},
      academic_year = ${String(body.academic_year || "2026-27") || "2026-27"},
      updated_at = now()
      WHERE id = ${id}`;
    return NextResponse.json({ status: "success", id });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { status: "error", message: "An error occurred while updating. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await sql`DELETE FROM students WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Delete failed." }, { status: 500 });
  }
}
