import { NextResponse } from "next/server";
import { sql, num, str } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { LEVELS } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      rows?: Record<string, unknown>[];
      create_missing_classes?: string;
    };
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const createMissing = body.create_missing_classes === "yes";
    const settings = await getSettings();
    let created = 0;
    let parentsCreated = 0;
    let parentsReused = 0;
    const classesCreated: string[] = [];
    const failed: { row: number; error: string }[] = [];

    const existingClassRows = await sql`SELECT class_level, section FROM classes`;
    const classSet = new Set(
      existingClassRows.map(
        (r) =>
          `${str((r as Record<string, unknown>).class_level)}|${str(
            (r as Record<string, unknown>).section
          )}`
      )
    );
    const parentRows = await sql`SELECT id, phone FROM parents WHERE phone <> ''`;
    const parentByPhone = new Map<string, string>();
    for (const r of parentRows) {
      const row = r as Record<string, unknown>;
      parentByPhone.set(str(row.phone), str(row.id));
    }
    const admRows = await sql`
      SELECT admission_number FROM students WHERE admission_number <> ''
    `;
    const existingAdm = new Set(
      admRows.map((r) => str((r as Record<string, unknown>).admission_number))
    );
    const maxRows = await sql`
      SELECT COALESCE(MAX(CASE WHEN admission_number ~ '^[0-9]+$' THEN admission_number::int END), 0) AS max_adm
      FROM students
    `;
    let nextAdm = num((maxRows[0] as Record<string, unknown>)?.max_adm) + 1;

    for (const row of rows) {
      try {
        const rowNumber = num(row.row_number);
        const name = str(row.name).trim();
        const className = str(row.class_name).trim();
        const section = str(row.section).trim().toUpperCase();
        if (!name) throw new Error("Missing Full Name");
        if (!LEVELS.includes(className))
          throw new Error(`Class "${className}" not found`);
        const key = `${className}|${section}`;
        if (!classSet.has(key)) {
          if (!createMissing) {
            throw new Error(
              `Class ${className}${section ? "-" + section : ""} is not set up`
            );
          }
          const order = (LEVELS.indexOf(className) + 1) * 10 + Math.max(0, "ABCDEF".indexOf(section || "A"));
          await sql`INSERT INTO classes (id, class_level, section, class_teacher, display_order)
            VALUES (gen_random_uuid()::text, ${className}, ${section || "A"}, '', ${order})
            ON CONFLICT (class_level, section) DO NOTHING`;
          classSet.add(key);
          classesCreated.push(`${className}-${section || "A"}`);
        }
        let admission = str(row.admission_number).trim();
        if (!admission) {
          while (existingAdm.has(String(nextAdm))) nextAdm++;
          admission = String(nextAdm++);
        }
        if (existingAdm.has(admission)) {
          throw new Error(`Admission No ${admission} already exists`);
        }
        const phone = str(row.primary_phone).replace(/\D/g, "").slice(-10);
        let parentId = "";
        const existingParentId = parentByPhone.get(phone);
        if (existingParentId) {
          parentId = existingParentId;
          parentsReused++;
        } else if (phone) {
          parentId = crypto.randomUUID();
          await sql`INSERT INTO parents (id, name, phone, email, address)
            VALUES (${parentId}, ${str(row.father_name) || str(row.mother_name)}, ${phone}, ${str(row.email)}, ${str(row.address)})`;
          parentByPhone.set(phone, parentId);
          parentsCreated++;
        }
        const father = str(row.father_name).trim();
        const mother = str(row.mother_name).trim();
        const transport =
          String(row.transportation_opt_in || "").trim().toLowerCase() === "yes"
            ? "Yes"
            : "No";
        await sql`INSERT INTO students (
          id, admission_number, name, class_name, section, roll_no, status, father_name, mother_name,
          parent_name, parent_id, parent_phone, secondary_phone, parent_email, date_of_birth, gender,
          blood_group, admission_date, previous_school, address, opening_dues, monthly_tuition_fee,
          transportation_opt_in, transportation_fee, academic_year
        ) VALUES (
          gen_random_uuid()::text, ${admission}, ${name}, ${className}, ${section || "A"},
          ${str(row.roll_no)}, 'Active', ${father}, ${mother}, ${father || mother}, ${parentId}, ${phone},
          ${str(row.secondary_phone).replace(/\D/g, "")}, ${str(row.email)}, ${str(row.date_of_birth)},
          ${str(row.gender)}, ${str(row.blood_group)}, ${str(row.admission_date)},
          ${str(row.previous_school)}, ${str(row.address)}, ${num(row.opening_dues)},
          NULL, ${transport}, ${num(row.transportation_fee)},
          ${settings.current_academic_year || "2026-27"}
        )`;
        existingAdm.add(admission);
        created++;
      } catch (err) {
        failed.push({
          row: num(row.row_number),
          error: err instanceof Error ? err.message : "Import failed",
        });
      }
    }
    return NextResponse.json({
      status: "success",
      created,
      parents_created: parentsCreated,
      parents_reused: parentsReused,
      classes_created: classesCreated,
      failed,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", error: "Import failed" }, { status: 500 });
  }
}
