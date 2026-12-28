import {
  amt,
  currentMonthISO,
  dmy,
  inr,
  monthLabel,
  todayISO,
} from "./format";
import { LEVELS } from "./types";
import type {
  FeeLedgerRow,
  Payment,
  Staff,
  StaffPayment,
  Student,
  StudentFinancial,
  Settings,
} from "./types";

export type StaffDues = {
  openingBalance: number;
  fixedSalary: number;
  previousDue: number;
  totalDue: number;
  paidThisMonth: number;
  remainingDue: number;
};

export function computeStudentFinancials(
  students: Student[],
  ledger: FeeLedgerRow[],
  payments: Payment[]
): StudentFinancial[] {
  const ledgerByStudent = new Map<string, FeeLedgerRow[]>();
  for (const row of ledger) {
    const list = ledgerByStudent.get(row.student_id) || [];
    list.push(row);
    ledgerByStudent.set(row.student_id, list);
  }
  const paymentsByStudent = new Map<string, Payment[]>();
  for (const p of payments) {
    const list = paymentsByStudent.get(p.student_id) || [];
    list.push(p);
    paymentsByStudent.set(p.student_id, list);
  }
  const today = todayISO();

  return students.map((s) => {
    const rows = ledgerByStudent.get(s.id) || [];
    const pays = paymentsByStudent.get(s.id) || [];
    const opening = Number(s.opening_dues) || 0;
    const ledgerDue = rows.reduce(
      (sum, r) => sum + (Number(r.amount_due) || 0) + (Number(r.late_fee) || 0),
      0
    );
    const totalDue = opening + ledgerDue;
    const concession = pays.reduce((sum, p) => sum + (Number(p.concession) || 0), 0);
    const paid = pays.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const balance = Math.round((totalDue - concession - paid) * 100) / 100;

    const dueDates = rows
      .map((r) => r.due_date)
      .filter((d): d is string => Boolean(d));
    dueDates.sort();
    const earliestDue = dueDates[0] || "";

    let collectStatus = "Unpaid";
    if (totalDue <= 0.005 && paid <= 0 && concession <= 0) {
      collectStatus = "No Dues";
    } else if (balance < -0.005) {
      collectStatus = "Advance";
    } else if (balance <= 0.005 && totalDue > 0) {
      collectStatus = "Paid";
    } else if (paid > 0 || concession > 0) {
      collectStatus =
        earliestDue && earliestDue < today ? "Overdue" : "Partial";
    } else if (earliestDue && earliestDue < today) {
      collectStatus = "Overdue";
    }

    let feeStatus = "No Dues";
    if (balance > 0.005) {
      feeStatus =
        earliestDue && earliestDue < today ? "Overdue" : "Due";
    } else if (paid > 0 || concession > 0 || totalDue > 0) {
      feeStatus = "Paid";
    }

    return {
      ...s,
      total_due: totalDue,
      opening_due: opening,
      ledger_due: ledgerDue,
      concession,
      paid,
      balance,
      fee_status: feeStatus,
      collect_status: collectStatus,
      receipt_count: pays.length,
      earliest_due: earliestDue,
    };
  });
}

export function computeStaffDues(
  staff: Staff,
  payments: StaffPayment[],
  selectedMonth: string
): StaffDues {
  const openingBalance = Number(staff.opening_balance) || 0;
  const fixedSalary = Number(staff.monthly_salary) || 0;
  const staffPayments = payments
    .filter((p) => p.staff_id === staff.id && p.status !== "Cancelled")
    .sort((a, b) =>
      String(a.payment_date || a.created_at || "").localeCompare(
        String(b.payment_date || b.created_at || "")
      )
    );
  const salaryPayments = staffPayments.filter(
    (p) => p.month_year !== "Opening Dues"
  );
  const pastPayments = salaryPayments.filter(
    (p) => p.month_year < selectedMonth
  );
  const monthPayments = salaryPayments.filter(
    (p) => p.month_year === selectedMonth
  );
  const paidThisMonth = monthPayments.reduce(
    (acc, p) => acc + (Number(p.amount_paid) || 0),
    0
  );
  let previousDue = openingBalance;
  if (pastPayments.length > 0) {
    previousDue =
      Number(pastPayments[pastPayments.length - 1].remaining_due) || 0;
  }
  const totalDue = fixedSalary + previousDue;
  const remainingDue = totalDue - paidThisMonth;
  return {
    openingBalance,
    fixedSalary,
    previousDue,
    totalDue,
    paidThisMonth,
    remainingDue,
  };
}

export function dashboardPendingStaffDues(
  staff: Staff[],
  payments: StaffPayment[]
): number {
  let total = 0;
  for (const s of staff) {
    const list = payments
      .filter(
        (p) =>
          p.staff_id === s.id &&
          p.status !== "Cancelled" &&
          p.month_year !== "Opening Dues"
      )
      .sort((a, b) => {
        const m = String(b.month_year || "").localeCompare(
          String(a.month_year || "")
        );
        if (m !== 0) return m;
        const d = String(b.payment_date || "").localeCompare(
          String(a.payment_date || "")
        );
        if (d !== 0) return d;
        return String(b.created_at || "").localeCompare(
          String(a.created_at || "")
        );
      });
    if (list.length) {
      const rem = Number(list[0].remaining_due) || 0;
      if (rem > 0) total += rem;
    } else if ((Number(s.opening_balance) || 0) > 0) {
      total += Number(s.opening_balance) || 0;
    }
  }
  return total;
}

export type FeeReport = {
  totalDue: number;
  concessions: number;
  collected: number;
  outstanding: number;
  advance: number;
  net: number;
  dayLabel: string;
  byDay: { date: string; receipts: number; amount: number }[];
  byDayTotal: { receipts: number; amount: number };
  byMonth: { month: string; label: string; receipts: number; amount: number }[];
  byFeeType: { feeType: string; due: number; paid: number; balance: number }[];
  byClass: { className: string; receipts: number; amount: number }[];
};

export function buildFeeReport(
  financials: StudentFinancial[],
  payments: Payment[],
  ledger: FeeLedgerRow[]
): FeeReport {
  const totalDue = financials.reduce((s, x) => s + x.total_due, 0);
  const concessions = payments.reduce(
    (s, p) => s + (Number(p.concession) || 0),
    0
  );
  const collected = payments.reduce(
    (s, p) => s + (Number(p.amount) || 0),
    0
  );
  const outstanding = financials.reduce(
    (s, x) => s + Math.max(0, x.balance),
    0
  );
  const advance = financials.reduce(
    (s, x) => s + Math.max(0, -x.balance),
    0
  );
  const net = totalDue - concessions - collected;

  const currentMonth = currentMonthISO();
  const dayMap = new Map<string, { receipts: number; amount: number }>();
  for (const p of payments) {
    if (p.payment_date.startsWith(currentMonth)) {
      const cur = dayMap.get(p.payment_date) || { receipts: 0, amount: 0 };
      cur.receipts += 1;
      cur.amount += Number(p.amount) || 0;
      dayMap.set(p.payment_date, cur);
    }
  }
  const byDay = [...dayMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, v]) => ({ date, ...v }));
  const byDayTotal = byDay.reduce(
    (acc, r) => ({
      receipts: acc.receipts + r.receipts,
      amount: acc.amount + r.amount,
    }),
    { receipts: 0, amount: 0 }
  );

  const monthMap = new Map<string, { receipts: number; amount: number }>();
  for (const p of payments) {
    const key = String(p.payment_date || "").slice(0, 7);
    if (!key) continue;
    const cur = monthMap.get(key) || { receipts: 0, amount: 0 };
    cur.receipts += 1;
    cur.amount += Number(p.amount) || 0;
    monthMap.set(key, cur);
  }
  const byMonth = [...monthMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, v]) => ({ month, label: monthLabel(month), ...v }));

  const ftMap = new Map<
    string,
    { due: number; paid: number; concession: number }
  >();
  for (const r of ledger) {
    const key = r.fee_type_name || "Fee";
    const cur = ftMap.get(key) || { due: 0, paid: 0, concession: 0 };
    cur.due += (Number(r.amount_due) || 0) + (Number(r.late_fee) || 0);
    cur.paid += Number(r.amount_paid) || 0;
    cur.concession += Number(r.concession_amount) || 0;
    ftMap.set(key, cur);
  }
  const byFeeType = [...ftMap.entries()].map(([feeType, v]) => ({
    feeType,
    due: v.due,
    paid: v.paid,
    balance: Math.max(0, v.due - v.concession - v.paid),
  }));

  const classMap = new Map<string, { receipts: number; amount: number }>();
  for (const p of payments) {
    const key =
      p.class_name || `${p.class_name}${p.section ? `-${p.section}` : ""}`;
    const cur = classMap.get(key) || { receipts: 0, amount: 0 };
    cur.receipts += 1;
    cur.amount += Number(p.amount) || 0;
    classMap.set(key, cur);
  }
  const classOrder = (name: string) => {
    const idx = name.lastIndexOf("-");
    const level = idx > 0 ? name.slice(0, idx) : name;
    const section = idx > 0 ? name.slice(idx + 1) : "";
    const li = LEVELS.indexOf(level);
    return [li < 0 ? 999 : li, section, name] as const;
  };
  const byClass = [...classMap.entries()]
    .sort((a, b) => {
      const [la, sa, na] = classOrder(a[0]);
      const [lb, sb, nb] = classOrder(b[0]);
      if (la !== lb) return la - lb;
      if (sa !== sb) return sa.localeCompare(sb);
      return na.localeCompare(nb);
    })
    .map(([className, v]) => ({ className, ...v }));

  return {
    totalDue,
    concessions,
    collected,
    outstanding,
    advance,
    net,
    dayLabel: new Date(
      Number(currentMonth.slice(0, 4)),
      Number(currentMonth.slice(5, 7)) - 1,
      1
    ).toLocaleString("en-IN", { month: "long", year: "numeric" }),
    byDay,
    byDayTotal,
    byMonth,
    byFeeType,
    byClass,
  };
}

export function receiptWaText(
  r: Payment,
  settings: Settings,
  fill: (kind: string, vals: Record<string, unknown>) => string
): string {
  const base = fill("receipt", {
    receipt_no: r.receipt_no,
    amount: amt(r.amount),
    date: dmy(r.payment_date),
    student_name: r.student_name,
    class: r.class_name,
    fee_types: r.fee_types || "Fee payment",
    balance: amt(r.balance_after),
  });
  return base;
}

export function defaultTuitionFor(
  className: string,
  feeTypes: { name: string; class_name: string; amount: number }[]
): number {
  const exact = feeTypes.find(
    (f) => f.name.toLowerCase() === "tuition" && f.class_name === className
  );
  if (exact) return Number(exact.amount) || 0;
  const all = feeTypes.find(
    (f) => f.name.toLowerCase() === "tuition" && f.class_name === "All"
  );
  return all ? Number(all.amount) || 0 : 0;
}

export function statusChipForFee(status: string): string {
  switch (status) {
    case "Paid":
      return "bg-green-100 text-green-800";
    case "Partial":
      return "bg-amber-100 text-amber-800";
    case "Advance":
      return "bg-green-100 text-green-800";
    case "Overdue":
      return "bg-red-100 text-red-800";
    case "No Dues":
      return "bg-slate-100 text-slate-700";
    default:
      return "bg-amber-100 text-amber-800";
  }
}

export function receiptHtml(r: Payment, settings: Settings): string {
  const g = String(r.gender || "").toLowerCase().trim();
  const rel =
    g === "female" || g === "girl" || g === "f"
      ? "D/O"
      : g === "male" || g === "boy" || g === "m"
      ? "S/O"
      : r.relation_label || "S/O or D/O";
  const sFather = r.father_name || "-";
  const sVillage = r.address || "-";
  const sClass = r.class_name || "-";
  const sAdm = r.admission_number || r.roll_no || "-";
  const logo = `<img src="${settings.logo || "/logo.svg"}" style="max-height:48px;max-width:140px;object-fit:contain;margin-bottom:4px" alt="Logo"><br>`;
  const concessionRow =
    Number(r.concession) > 0
      ? `<tr><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#059669">Fee Concession / Waiver</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;color:#059669">-Rs ${amt(
          r.concession
        )}</td></tr>`
      : "";
  return `<!DOCTYPE html><html><head><title>Receipt ${r.receipt_no}</title><meta charset="utf-8">
  <style>@page{size:A5 landscape;margin:8mm}body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:16px;color:#1e293b;background:#fff;margin:0}.card{max-width:650px;margin:0 auto;border:1.5px solid #059669;border-radius:10px;padding:20px}.header{text-align:center;border-bottom:2px solid #059669;padding-bottom:12px;margin-bottom:14px}.school-name{font-size:19px;font-weight:700;color:#065f46;margin:0;text-transform:uppercase;letter-spacing:.5px}.sub-title{font-size:12px;color:#475569;margin-top:2px}.badge{display:inline-block;background:#d1fae5;color:#065f46;font-weight:700;font-size:11px;padding:2px 10px;border-radius:9999px;margin-top:6px;border:1px solid #a7f3d0;text-transform:uppercase}.meta-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;margin-bottom:14px}.meta-item{background:#f8fafc;padding:8px 12px;border-radius:6px;border:1px solid #e2e8f0}.meta-label{color:#64748b;font-size:10px;text-transform:uppercase;letter-spacing:.5px}.meta-val{font-weight:600;color:#0f172a;margin-top:2px}.table{width:100%;border-collapse:collapse;margin-bottom:12px;font-size:12px}.table th{background:#f1f5f9;text-align:left;padding:6px 10px;color:#475569;font-size:10px;text-transform:uppercase}.table td{padding:8px 10px;border-bottom:1px solid #e2e8f0}.tot-row td{font-weight:700;font-size:13px;background:#ecfdf5;color:#065f46;border-top:1.5px solid #10b981}.footer{display:flex;justify-content:space-between;align-items:flex-end;margin-top:14px;padding-top:10px;border-top:1px dashed #cbd5e1;font-size:11px;color:#64748b}.stamp{border:2px solid #16a34a;color:#16a34a;font-weight:700;text-transform:uppercase;padding:4px 12px;border-radius:6px;letter-spacing:1px;display:inline-block;font-size:12px}</style></head><body>
  <div class="card">
    <div class="header">${logo}
      <h1 class="school-name">${settings.school_name || "Kilkari The Education Point"}</h1>
      ${settings.address ? `<div class="sub-title">${settings.address}</div>` : ""}
      <div class="sub-title" style="font-size:11px;color:#64748b">${
        settings.phone ? `Ph: ${settings.phone}` : ""
      }${settings.email ? `${settings.phone ? " · " : ""}Email: ${settings.email}` : ""}</div>
      <div style="font-size:11px;color:#047857;font-weight:600;margin-top:2px">${
        settings.affiliation_board ? `Board: ${settings.affiliation_board}` : ""
      }${settings.udise_code ? ` · UDISE: ${settings.udise_code}` : ""}${
    settings.current_academic_year
      ? ` · Session: ${settings.current_academic_year}`
      : ""
  }</div>
      <div class="badge">OFFICIAL FEE RECEIPT</div>
    </div>
    <div class="meta-grid">
      <div class="meta-item"><div class="meta-label">Receipt No</div><div class="meta-val">${
        r.receipt_no || "-"
      }</div></div>
      <div class="meta-item"><div class="meta-label">Payment Date</div><div class="meta-val">${dmy(
        r.payment_date
      )}</div></div>
      <div class="meta-item"><div class="meta-label">Student Name</div><div class="meta-val">${
        r.student_name
      } (Adm: ${sAdm})</div></div>
      <div class="meta-item"><div class="meta-label">Class & Section</div><div class="meta-val">${sClass}${
    r.section && !sClass.includes(r.section) ? ` - ${r.section}` : ""
  }</div></div>
      <div class="meta-item"><div class="meta-label">Father's Name (${rel})</div><div class="meta-val">${sFather}</div></div>
      <div class="meta-item"><div class="meta-label">Village / Address</div><div class="meta-val">${sVillage}</div></div>
      <div class="meta-item" style="grid-column:span 2"><div class="meta-label">Payment Mode & Reference</div><div class="meta-val">${
        r.payment_method
      }${r.reference_no ? ` · Ref: ${r.reference_no}` : ""} · Period: ${
    r.fee_month || r.fee_types || "Tuition & Academic Fees"
  }</div></div>
    </div>
    <table class="table"><thead><tr><th>Description</th><th style="text-align:right">Amount</th></tr></thead><tbody>
      <tr><td>${
        r.fee_types || r.fee_month || "Tuition & Academic Fees"
      }</td><td style="text-align:right">${inr(r.amount)}</td></tr>
      ${concessionRow}
      <tr class="tot-row"><td>Total Amount Paid</td><td style="text-align:right">${inr(
        r.amount
      )}</td></tr>
    </tbody></table>
    <div style="font-size:11px;color:#64748b;margin-bottom:12px">Outstanding Balance Remaining: <strong style="color:${
      Number(r.balance_after) > 0 ? "#dc2626" : "#16a34a"
    }">${inr(r.balance_after || 0)}</strong></div>
    <div class="footer"><div>Valid electronic receipt generated by school office.</div><div style="text-align:center"><div class="stamp">PAID</div><div style="margin-top:4px;font-size:10px">Authorized Signatory</div></div></div>
  </div></body></html>`;
}
