import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { todayISO } from "@/lib/format";
import type { FeeType, Student } from "@/lib/types";

function dueDateFor(dueDay: number | null, provided: string): string {
  if (provided) return provided;
  const today = todayISO();
  const [y, m] = today.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const day = Math.min(Math.max(dueDay || 10, 1), lastDay);
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      class_sections?: string[];
      fee_type_ids?: string[];
      period_label?: string;
      due_date?: string;
    };
    const classSections = Array.isArray(body.class_sections) ? body.class_sections : [];
    const feeTypeIds = Array.isArray(body.fee_type_ids) ? body.fee_type_ids : [];
    const periodLabel = String(body.period_label || "").trim();
    const errs: string[] = [];
    if (!classSections.length) errs.push("Select at least one class.");
    if (!feeTypeIds.length) errs.push("Select at least one fee type.");
    if (!periodLabel) errs.push("Enter a period.");
    if (errs.length) {
      return NextResponse.json({ status: "error", message: errs.join(" ") }, { status: 400 });
    }
    const studentRows = await sql`SELECT * FROM students WHERE status = 'Active'`;
    const students: Student[] = studentRows.map((r) => {
      const row = r as Record<string, unknown>;
      return {
        ...(row as unknown as Student),
        opening_dues: Number(row.opening_dues) || 0,
        monthly_tuition_fee:
          row.monthly_tuition_fee === null || row.monthly_tuition_fee === undefined
            ? null
            : Number(row.monthly_tuition_fee),
        transportation_fee: Number(row.transportation_fee) || 0,
      };
    });
    const ftRows = await sql`SELECT * FROM fee_types`;
    const feeTypes: FeeType[] = ftRows
      .map((r) => {
        const row = r as Record<string, unknown>;
        return {
          id: String(row.id),
          name: String(row.name),
          class_name: String(row.class_name || "All"),
          amount: Number(row.amount) || 0,
          frequency: String(row.frequency || "Monthly"),
          due_day: row.due_day === null || row.due_day === undefined ? null : Number(row.due_day),
          late_fee_amount: Number(row.late_fee_amount) || 0,
        };
      })
      .filter((f) => feeTypeIds.includes(f.id));

    const existing = await sql`SELECT student_id, fee_type_name FROM fee_ledger WHERE period_label = ${periodLabel}`;
    const existingKeys = new Set(
      existing.map(
        (r) =>
          `${String((r as Record<string, unknown>).student_id)}|${String(
            (r as Record<string, unknown>).fee_type_name
          )}`
      )
    );

    function selectedClass(className: string, section: string) {
      return classSections.some((sel) => {
        if (sel.includes("|")) {
          const [c, s] = sel.split("|");
          return c === className && s === section;
        }
        return sel === className;
      });
    }

    let created = 0;
    let skipped = 0;
    for (const student of students) {
      if (!selectedClass(student.class_name, student.section)) continue;
      for (const ft of feeTypes) {
        if (ft.class_name !== "All" && ft.class_name !== student.class_name) continue;
        const isTransport = ft.name.toLowerCase().includes("transport");
        const isTuition = ft.name.toLowerCase().includes("tuition");
        if (isTransport && student.transportation_opt_in !== "Yes") continue;
        const amount = isTransport
          ? student.transportation_fee > 0
            ? student.transportation_fee
            : ft.amount
          : isTuition
          ? student.monthly_tuition_fee !== null && student.monthly_tuition_fee > 0
            ? student.monthly_tuition_fee
            : ft.amount
          : ft.amount;
        if (!(amount > 0)) continue;
        const key = `${student.id}|${ft.name}`;
        if (existingKeys.has(key)) {
          skipped++;
          continue;
        }
        const dueDate = dueDateFor(ft.due_day, String(body.due_date || ""));
        await sql`INSERT INTO fee_ledger (
          id, student_id, student_name, fee_type_name, period_label, amount_due,
          amount_paid, concession_amount, late_fee, balance, status, due_date, fee_month
        ) VALUES (
          gen_random_uuid()::text, ${student.id}, ${student.name}, ${ft.name}, ${periodLabel},
          ${amount}, 0, 0, 0, ${amount}, 'Unpaid', ${dueDate}, ${periodLabel}
        )`;
        existingKeys.add(key);
        created++;
      }
    }
    const message = `Generated ${created} dues rows for ${periodLabel}${
      skipped ? ` (${skipped} already existed)` : ""
    }.`;
    return NextResponse.json({ status: "success", created, skipped, message });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Generate Dues failed." }, { status: 500 });
  }
}
