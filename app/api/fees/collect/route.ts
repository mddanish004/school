import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { computeStudentFinancials } from "@/lib/finance";
import { relationLabel, todayISO } from "@/lib/format";
import type { FeeLedgerRow, Payment, Settings, Student } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const studentId = String(body.student_id || "");
    const amount = Number(body.amount) || 0;
    const concession = Math.max(0, Number(body.concession) || 0);
    const concessionReason = String(body.concession_reason || "").trim();
    if (!studentId) {
      return NextResponse.json({ status: "error", message: "Student not found." }, { status: 400 });
    }
    if (!(amount > 0) && !(concession > 0)) {
      return NextResponse.json({ status: "error", message: "Enter the amount received." }, { status: 400 });
    }
    if (concession > 0 && !concessionReason) {
      return NextResponse.json({ status: "error", message: "Give a reason for the concession." }, { status: 400 });
    }
    const [studentRows, settingsRows, ledgerRows, paymentRows] = await Promise.all([
      sql`SELECT * FROM students WHERE id = ${studentId}`,
      sql`SELECT * FROM settings WHERE id = 1`,
      sql`SELECT * FROM fee_ledger WHERE student_id = ${studentId} ORDER BY due_date, created_at`,
      sql`SELECT * FROM payments WHERE student_id = ${studentId}`,
    ]);
    if (!studentRows.length) {
      return NextResponse.json({ status: "error", message: "Student not found." }, { status: 404 });
    }
    const sr = studentRows[0] as Record<string, unknown>;
    const student: Student = {
      ...(sr as unknown as Student),
      opening_dues: Number(sr.opening_dues) || 0,
      monthly_tuition_fee:
        sr.monthly_tuition_fee === null || sr.monthly_tuition_fee === undefined
          ? null
          : Number(sr.monthly_tuition_fee),
      transportation_fee: Number(sr.transportation_fee) || 0,
      roll_no: String(sr.roll_no || ""),
      admission_number: String(sr.admission_number || ""),
      status: String(sr.status || "Active"),
      class_name: String(sr.class_name || ""),
      section: String(sr.section || ""),
      father_name: String(sr.father_name || ""),
      parent_name: String(sr.parent_name || ""),
      mother_name: String(sr.mother_name || ""),
      parent_phone: String(sr.parent_phone || ""),
      secondary_phone: String(sr.secondary_phone || ""),
      parent_email: String(sr.parent_email || ""),
      date_of_birth: String(sr.date_of_birth || ""),
      gender: String(sr.gender || ""),
      blood_group: String(sr.blood_group || ""),
      admission_date: String(sr.admission_date || ""),
      previous_school: String(sr.previous_school || ""),
      address: String(sr.address || ""),
      academic_year: String(sr.academic_year || "2026-27"),
      parent_notified: String(sr.parent_notified || "No"),
      notified_channel: String(sr.notified_channel || "WhatsApp"),
      notified_date: String(sr.notified_date || ""),
      id: String(sr.id),
      name: String(sr.name || ""),
      parent_id: String(sr.parent_id || ""),
    } as unknown as Student;
    const ledger: FeeLedgerRow[] = ledgerRows.map((r) => {
      const row = r as Record<string, unknown>;
      return {
        id: String(row.id),
        student_id: String(row.student_id),
        student_name: String(row.student_name || ""),
        fee_type_name: String(row.fee_type_name || ""),
        period_label: String(row.period_label || ""),
        amount_due: Number(row.amount_due) || 0,
        amount_paid: Number(row.amount_paid) || 0,
        concession_amount: Number(row.concession_amount) || 0,
        late_fee: Number(row.late_fee) || 0,
        balance: Number(row.balance) || 0,
        status: String(row.status || "Unpaid"),
        due_date: String(row.due_date || ""),
        fee_month: String(row.fee_month || ""),
        payment_date: String(row.payment_date || ""),
        payment_method: String(row.payment_method || ""),
        reference_no: String(row.reference_no || ""),
        receipt_no: String(row.receipt_no || ""),
        collected_by: String(row.collected_by || ""),
        concession_reason: String(row.concession_reason || ""),
        note: String(row.note || ""),
      };
    });
    const payments: Payment[] = paymentRows.map((r) => {
      const row = r as Record<string, unknown>;
      let allocations: Payment["allocations"] = [];
      if (Array.isArray(row.allocations)) allocations = row.allocations as Payment["allocations"];
      else if (typeof row.allocations === "string") {
        try {
          allocations = JSON.parse(row.allocations);
        } catch {
          allocations = [];
        }
      }
      return {
        id: String(row.id),
        receipt_no: String(row.receipt_no || ""),
        student_id: String(row.student_id),
        student_name: String(row.student_name || ""),
        father_name: String(row.father_name || ""),
        gender: String(row.gender || ""),
        relation_label: String(row.relation_label || "S/O or D/O"),
        class_name: String(row.class_name || ""),
        section: String(row.section || ""),
        address: String(row.address || ""),
        admission_number: String(row.admission_number || ""),
        roll_no: String(row.roll_no || ""),
        parent_phone: String(row.parent_phone || ""),
        fee_month: String(row.fee_month || ""),
        fee_types: String(row.fee_types || "Fee payment"),
        payment_date: String(row.payment_date || ""),
        payment_method: String(row.payment_method || "Cash"),
        reference_no: String(row.reference_no || ""),
        amount: Number(row.amount) || 0,
        concession: Number(row.concession) || 0,
        concession_reason: String(row.concession_reason || ""),
        note: String(row.note || ""),
        collected_by: String(row.collected_by || ""),
        balance_after: Number(row.balance_after) || 0,
        allocations,
      };
    });
    const settingsRow = (settingsRows[0] as Record<string, unknown>) || {};
    const settings: Settings = {
      id: 1,
      school_name: String(settingsRow.school_name || ""),
      logo: String(settingsRow.logo || ""),
      address: String(settingsRow.address || ""),
      phone: String(settingsRow.phone || ""),
      email: String(settingsRow.email || ""),
      affiliation_board: String(settingsRow.affiliation_board || "CBSE"),
      udise_code: String(settingsRow.udise_code || ""),
      current_academic_year: String(settingsRow.current_academic_year || "2026-27"),
      academic_year_start_month: Number(settingsRow.academic_year_start_month) || 4,
      whatsapp_country_code: String(settingsRow.whatsapp_country_code || "91"),
      language: String(settingsRow.language || "English"),
      receipt_prefix: String(settingsRow.receipt_prefix || "REC-"),
      receipt_next_number: Number(settingsRow.receipt_next_number) || 1,
      grade_scale: [],
      whatsapp_template_absence: "",
      whatsapp_template_receipt: "",
      whatsapp_template_reminder: "",
      whatsapp_template_announcement: "",
    };
    const [fin] = computeStudentFinancials([student], ledger, payments);
    const payable = Math.max(0, fin.balance);

    // Allocate concession first, then the amount received, across pending dues.
    let remainingConcession = concession;
    let remainingAmount = amount;
    let openingOutstanding = Math.max(0, student.opening_dues);
    const openingAllocated = payments.reduce((sum, p) => {
      if (p.allocations && p.allocations.length) {
        return (
          sum +
          p.allocations
            .filter((a) => a.fee_type === "Opening Dues")
            .reduce(
              (s, a) => s + (Number(a.amount) || 0) + (Number(a.concession) || 0),
              0
            )
        );
      }
      // Older receipts were recorded against opening dues before allocation
      // rows existed; treat their full value as applied to opening dues.
      return sum + (Number(p.amount) || 0) + (Number(p.concession) || 0);
    }, 0);
    const openingRemaining = Math.max(
      0,
      openingOutstanding - Math.min(openingOutstanding, openingAllocated)
    );

    type NewAlloc = {
      fee_type: string;
      period: string;
      amount: number;
      concession: number;
      ledger_id?: string;
    };
    const allocations: NewAlloc[] = [];
    function applyTo(
      feeType: string,
      period: string,
      outstanding: number,
      ledgerId?: string
    ) {
      let avail = Math.max(0, outstanding);
      const conc = Math.min(remainingConcession, avail);
      remainingConcession -= conc;
      avail -= conc;
      const amt = Math.min(remainingAmount, avail);
      remainingAmount -= amt;
      avail -= amt;
      if (conc > 0 || amt > 0) {
        allocations.push({
          fee_type: feeType,
          period,
          amount: amt,
          concession: conc,
          ...(ledgerId ? { ledger_id: ledgerId } : {}),
        });
      }
      return { conc, amt };
    }

    if (openingRemaining > 0 && (remainingConcession > 0 || remainingAmount > 0)) {
      applyTo("Opening Dues", "Prior Balance", openingRemaining);
    }
    for (const row of ledger) {
      if (!(remainingConcession > 0 || remainingAmount > 0)) break;
      const rowOutstanding = Math.max(
        0,
        row.amount_due + row.late_fee - row.amount_paid - row.concession_amount
      );
      if (rowOutstanding <= 0) continue;
      const applied = applyTo(row.fee_type_name, row.period_label, rowOutstanding, row.id);
      if (applied.conc > 0 || applied.amt > 0) {
        const newPaid = row.amount_paid + applied.amt;
        const newConc = row.concession_amount + applied.conc;
        const newBalance = Math.max(0, row.amount_due + row.late_fee - newPaid - newConc);
        await sql`UPDATE fee_ledger SET
          amount_paid = ${newPaid},
          concession_amount = ${newConc},
          balance = ${newBalance},
          status = ${newBalance <= 0.005 ? "Paid" : "Partial"},
          payment_date = ${String(body.payment_date || todayISO())},
          payment_method = ${String(body.payment_method || "Cash")},
          reference_no = ${String(body.reference_number || "")},
          collected_by = ${String(body.collected_by || "Md.Danish Ansari")},
          concession_reason = ${concessionReason},
          updated_at = now()
          WHERE id = ${row.id}`;
      }
    }

    const prefix = settings.receipt_prefix || "REC-";
    const nextNo = settings.receipt_next_number || 1;
    const receiptNo = `${prefix}${nextNo}`;
    await sql`UPDATE settings SET receipt_next_number = ${nextNo + 1}, updated_at = now() WHERE id = 1`;

    const paymentId = crypto.randomUUID();
    const date = String(body.payment_date || todayISO());
    const method = String(body.payment_method || "Cash");
    const refNo = String(body.reference_number || "");
    const balanceAfter = Math.round((fin.balance - concession - amount) * 100) / 100;
    const classDisplay = `${student.class_name}-${student.section}`;
    const rel = relationLabel(student.gender, "S/O or D/O");
    await sql`INSERT INTO payments (
      id, receipt_no, student_id, student_name, father_name, gender, relation_label, class_name,
      section, address, admission_number, roll_no, parent_phone, fee_month, fee_types, payment_date,
      payment_method, reference_no, amount, concession, concession_reason, note, collected_by,
      balance_after, allocations
    ) VALUES (
      ${paymentId}, ${receiptNo}, ${student.id}, ${student.name}, ${student.father_name || student.parent_name},
      ${student.gender || ""}, ${rel}, ${classDisplay}, ${student.section}, ${student.address || ""},
      ${student.admission_number || ""}, ${student.roll_no || ""}, ${student.parent_phone || ""}, '', 'Fee payment', ${date},
      ${method}, ${refNo}, ${amount}, ${concession}, ${concessionReason}, ${String(body.note || "")},
      'Md.Danish Ansari', ${balanceAfter}, ${JSON.stringify(allocations)}::jsonb
    )`;
    const payment: Payment = {
      id: paymentId,
      receipt_no: receiptNo,
      student_id: student.id,
      student_name: student.name,
      father_name: student.father_name || student.parent_name || "",
      gender: student.gender || "",
      relation_label: rel,
      class_name: classDisplay,
      section: student.section,
      address: student.address || "",
      admission_number: student.admission_number || "",
      roll_no: student.roll_no || "",
      parent_phone: student.parent_phone || "",
      fee_month: "",
      fee_types: "Fee payment",
      payment_date: date,
      payment_method: method,
      reference_no: refNo,
      amount,
      concession,
      concession_reason: concessionReason,
      note: String(body.note || ""),
      collected_by: "Md.Danish Ansari",
      balance_after: balanceAfter,
      allocations: allocations.map((a) => ({
        fee_type: a.fee_type,
        period: a.period,
        amount: a.amount,
        concession: a.concession,
        ledger_id: a.ledger_id,
      })),
    };
    return NextResponse.json({ status: "success", ...payment, payment });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Failed to process payment." }, { status: 500 });
  }
}
