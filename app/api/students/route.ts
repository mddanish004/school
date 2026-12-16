import { NextResponse } from "next/server";
import { sql, num, str } from "@/lib/db";
import { todayISO } from "@/lib/format";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = str(body.name).trim();
    const className = str(body.class_name).trim();
    const section = str(body.section).trim();
    const phoneRaw = String(body.parent_phone || "").replace(/\D/g, "");
    const errors: string[] = [];
    if (!name) errors.push("Student name is required.");
    if (!className || !section) errors.push("Pick a class and section.");
    if (phoneRaw.length < 10) errors.push("Enter a 10-digit parent phone number.");

    const maxRows = await sql`
      SELECT COALESCE(MAX(CASE WHEN admission_number ~ '^[0-9]+$' THEN admission_number::int END), 0) AS max_adm
      FROM students
    `;
    const nextAdmission = String(num((maxRows[0] as Record<string, unknown>)?.max_adm) + 1);
    let admission = String(body.admission_number || "").trim() || nextAdmission;
    const dup = await sql`SELECT id FROM students WHERE admission_number = ${admission} LIMIT 1`;
    if (dup.length) errors.push(`Admission number ${admission} is already used.`);
    if (errors.length) {
      return NextResponse.json({ status: "error", message: errors.join(" ") }, { status: 400 });
    }

    const id = crypto.randomUUID();
    const father = str(body.father_name).trim();
    const mother = str(body.mother_name).trim();
    const parentName = father || mother;
    const phone = phoneRaw.slice(-10);
    let parentId = "";
    if (phone) {
      const existingParent = await sql`SELECT id FROM parents WHERE phone = ${phone} LIMIT 1`;
      if (existingParent.length) {
        parentId = str((existingParent[0] as Record<string, unknown>).id);
      } else {
        parentId = crypto.randomUUID();
        await sql`INSERT INTO parents (id, name, phone, email, address)
          VALUES (${parentId}, ${parentName}, ${phone}, ${str(body.parent_email)}, ${str(body.address)})`;
      }
    }
    const monthly =
      body.monthly_tuition_fee === null ||
      body.monthly_tuition_fee === undefined ||
      String(body.monthly_tuition_fee).trim() === ""
        ? null
        : Number(body.monthly_tuition_fee);
    const academicYear = str(body.academic_year, "2026-27") || "2026-27";
    const genderRaw = str(body.gender).trim();
    const gender =
      genderRaw.toLowerCase() === "female" || genderRaw.toLowerCase() === "girl"
        ? "Female"
        : genderRaw.toLowerCase() === "male" || genderRaw.toLowerCase() === "boy"
        ? "Male"
        : genderRaw;

    await sql`INSERT INTO students (
      id, admission_number, name, class_name, section, roll_no, status, father_name, mother_name,
      parent_name, parent_id, parent_phone, secondary_phone, parent_email, date_of_birth, gender,
      blood_group, admission_date, previous_school, address, opening_dues, monthly_tuition_fee,
      transportation_opt_in, transportation_fee, academic_year
    ) VALUES (
      ${id}, ${admission}, ${name}, ${className}, ${section}, ${str(body.roll_no).trim()},
      ${str(body.status, "Active")}, ${father}, ${mother}, ${parentName}, ${parentId}, ${phone},
      ${str(body.secondary_phone).replace(/\D/g, "")}, ${str(body.parent_email).trim()},
      ${str(body.date_of_birth)}, ${gender}, ${str(body.blood_group)}, ${str(body.admission_date)},
      ${str(body.previous_school)}, ${str(body.address)}, ${Number(body.opening_dues) || 0},
      ${monthly}, ${str(body.transportation_opt_in, "No") === "Yes" ? "Yes" : "No"},
      ${Number(body.transportation_fee) || 0}, ${academicYear}
    )`;
    return NextResponse.json({ status: "success", id });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { status: "error", message: "An error occurred while saving. Please try again." },
      { status: 500 }
    );
  }
}
