"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  apiRequest,
  printHtml,
  sendPdfOnWhatsApp,
  showLoading,
  toast,
} from "@/lib/client";
import { receiptHtml } from "@/lib/finance";
import {
  amt,
  dmy,
  fillTemplate,
  inr,
  pad2,
  relationLabel,
  signedInr,
  todayISO,
  waLink,
} from "@/lib/format";
import type {
  AttendanceRecord,
  FeeLedgerRow,
  Payment,
  Settings,
  Student,
  StudentFinancial,
  TimetableSlot,
} from "@/lib/types";
import DateInput from "@/components/DateInput";

type Props = {
  settings: Settings;
  student: Student;
  financial: StudentFinancial;
  ledger: FeeLedgerRow[];
  payments: Payment[];
  attendance: AttendanceRecord[];
  slots: TimetableSlot[];
};

const inputClass =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 outline-none";

export default function StudentDetailClient({
  settings,
  student,
  financial,
  ledger,
  payments,
  attendance,
  slots,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState("overview");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: student.name || "",
    roll_no: student.roll_no || "",
    class_name: student.class_name || "",
    section: student.section || "",
    admission_number: student.admission_number || "",
    father_name: student.father_name || "",
    opening_dues: String(student.opening_dues ?? 0),
    monthly_tuition_fee:
      student.monthly_tuition_fee === null || student.monthly_tuition_fee === undefined
        ? ""
        : String(student.monthly_tuition_fee),
    transportation_opt_in: student.transportation_opt_in || "No",
    transportation_fee:
      student.transportation_fee !== undefined && student.transportation_fee !== null
        ? String(student.transportation_fee)
        : "",
    date_of_birth: student.date_of_birth || "",
    gender: student.gender || "",
    blood_group: student.blood_group || "",
    status: student.status || "Active",
    address: student.address || "",
  });

  const rel = relationLabel(student.gender, "S/O");
  const waText = `Dear parent of ${student.name}, `;
  const classOptions = ["Play Group", "Nursery", "LKG", "UKG", "1", "2"];
  if (student.class_name && !classOptions.includes(student.class_name)) {
    classOptions.push(student.class_name);
  }

  const attMap = useMemo(() => {
    const map: Record<string, AttendanceRecord> = {};
    for (const a of attendance) map[a.attendance_date] = a;
    return map;
  }, [attendance]);

  const yearStats = useMemo(() => {
    const year = String(new Date().getFullYear());
    const list = attendance.filter((a) => a.attendance_date.startsWith(year));
    const marked = list.length;
    const present = list.filter(
      (a) => a.status === "Present" || a.status === "Late"
    ).length;
    return { marked, present, pct: marked ? Math.round((present * 100) / marked) : 0 };
  }, [attendance]);

  const initialMonth = useMemo(() => {
    const keys = Object.keys(attMap).sort();
    const now = todayISO().slice(0, 7);
    if (keys.length && !keys.some((k) => k.startsWith(now))) {
      const last = keys[keys.length - 1];
      return new Date(Number(last.slice(0, 4)), Number(last.slice(5, 7)) - 1, 1);
    }
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  }, [attMap]);
  const [calMonth, setCalMonth] = useState(initialMonth);

  function updateForm(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function saveStudent(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    showLoading(true);
    const res = await apiRequest(`/api/students/${student.id}`, {
      method: "PUT",
      body: JSON.stringify({
        ...student,
        ...form,
        parent_name: form.father_name || student.mother_name || "",
        opening_dues: Number(form.opening_dues) || 0,
        monthly_tuition_fee:
          form.monthly_tuition_fee.trim() === ""
            ? null
            : Number(form.monthly_tuition_fee),
        transportation_fee: Number(form.transportation_fee) || 0,
      }),
    });
    showLoading(false);
    setSaving(false);
    if (res.ok && res.data.status !== "error") {
      alert("Student details updated.");
      window.location.reload();
    } else {
      alert(res.data.message || "An error occurred while updating.");
    }
  }

  function handleWaClick() {
    apiRequest("/api/notify", {
      method: "POST",
      body: JSON.stringify({ docname: "Students", id: student.id }),
    }).catch(() => {});
  }

  const statusChip = (status: string) => {
    switch (status) {
      case "Paid":
        return "bg-green-100 text-green-800";
      case "Partial":
        return "bg-amber-100 text-amber-800";
      case "Overdue":
        return "bg-red-100 text-red-800";
      case "Advance":
        return "bg-green-100 text-green-800";
      default:
        return "bg-amber-100 text-amber-800";
    }
  };

  const feeRows = ledger.map((r) => ({ ...r }));
  const totalRowLabel =
    ledger.length > 0 ? "Net Total" : "Net Total (Opening Dues)";

  const receiptActions = (p: Payment) => {
    const pdfUrl = `/api/fees/receipts/${p.id}/pdf`;
    const waMsg = fillTemplate(
      "receipt",
      {
        receipt_no: p.receipt_no,
        amount: amt(p.amount),
        date: dmy(p.payment_date),
        student_name: p.student_name,
        class: p.class_name,
        fee_types: p.fee_types || "school fees",
        balance: amt(p.balance_after),
      },
      settings
    );
    return (
      <td className="px-4 py-3 text-sm text-right whitespace-nowrap">
        <button
          type="button"
          className="vm-rec-print text-blue-600 hover:text-blue-800 mr-3"
          title="View / Print digital receipt" aria-label="View / Print digital receipt"
          onClick={() => printHtml(receiptHtml(p, settings))}
        >
          <i className="fa-solid fa-eye" />
        </button>
        <button
          type="button"
          className="vm-rec-regen text-amber-600 hover:text-amber-800 mr-3"
          title="Regenerate Receipt PDF" aria-label="Regenerate Receipt PDF"
          onClick={() => toast("Receipt regenerated", "success")}
        >
          <i className="fa-solid fa-rotate" />
        </button>
        <a
          href={pdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="vm-rec-pdf text-red-600 hover:text-red-800 mr-3"
          title="Download PDF" aria-label="Download PDF"
        >
          <i className="fa-solid fa-file-pdf" />
        </a>
        {p.parent_phone && (
          <button
            type="button"
            className="vm-rec-wa text-green-600 hover:text-green-800"
            title="Send receipt PDF on WhatsApp to parent" aria-label="Send receipt PDF on WhatsApp to parent"
            onClick={() => {
              void sendPdfOnWhatsApp({
                pdfUrl,
                filename: `Receipt_${p.receipt_no}.pdf`,
                phone: p.parent_phone,
                countryCode: settings.whatsapp_country_code,
                message: waMsg,
              });
              apiRequest("/api/notify", {
                method: "POST",
                body: JSON.stringify({ docname: "Fees", id: p.id }),
              }).catch(() => {});
            }}
          >
            <i className="fa-brands fa-whatsapp" />
          </button>
        )}
      </td>
    );
  };

  const renderCalendar = () => {
    const y = calMonth.getFullYear();
    const m = calMonth.getMonth();
    const first = (new Date(y, m, 1).getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const cells: React.ReactNode[] = [];
    for (let i = 0; i < first; i++) cells.push(<div key={`blank-${i}`} />);
    let marked = 0;
    let present = 0;
    const colors: Record<string, string> = {
      Present: "bg-green-500 text-white",
      Absent: "bg-red-500 text-white",
      Late: "bg-amber-400 text-white",
      Leave: "bg-sky-400 text-white",
    };
    for (let d = 1; d <= days; d++) {
      const key = `${y}-${pad2(m + 1)}-${pad2(d)}`;
      const rec = attMap[key];
      const st = rec?.status;
      if (st) {
        marked++;
        if (st === "Present" || st === "Late") present++;
      }
      cells.push(
        <div
          key={key}
          className={`h-10 rounded flex items-center justify-center text-sm ${
            st
              ? colors[st] || "bg-slate-300"
              : "bg-slate-50 border border-slate-100 text-slate-400"
          }`}
          title={`${dmy(key)}${st ? `: ${st}` : ""}`}
        >
          {d}
        </div>
      );
    }
    const monthLabel = calMonth.toLocaleString("en-IN", {
      month: "long",
      year: "numeric",
    });
    const monthPct = marked
      ? `Month: ${Math.round((present * 1000) / marked) / 10}% (${present} of ${marked} days)`
      : "No attendance marked this month";
    return (
      <>
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            id="cal-prev"
            onClick={() =>
              setCalMonth(new Date(y, m - 1, 1))
            }
            className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm hover:bg-slate-50"
          >
            <i className="fa-solid fa-chevron-left" />
          </button>
          <div className="text-center">
            <div className="font-semibold text-slate-800" id="cal-title">
              {monthLabel}
            </div>
            <div className="text-xs text-slate-500" id="cal-month-pct">
              {monthPct}
            </div>
          </div>
          <button
            type="button"
            id="cal-next"
            onClick={() => setCalMonth(new Date(y, m + 1, 1))}
            className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm hover:bg-slate-50"
          >
            <i className="fa-solid fa-chevron-right" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 mb-1">
          <div>Mon</div>
          <div>Tue</div>
          <div>Wed</div>
          <div>Thu</div>
          <div>Fri</div>
          <div>Sat</div>
          <div>Sun</div>
        </div>
        <div className="grid grid-cols-7 gap-1" id="cal-grid">
          {cells}
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-green-500 inline-block" /> Present
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-red-500 inline-block" /> Absent
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-amber-400 inline-block" /> Late
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-sky-400 inline-block" /> Leave
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-slate-50 border border-slate-200 inline-block" /> Not marked
          </span>
        </div>
      </>
    );
  };

  return (
    <div
      id="page-parent"
      className="ui-page"
    >
      <div
        id="fuzen-student-header"
        className="fuzen-html-div bg-white border border-slate-200 rounded-xl shadow-sm p-6 mb-6"
      >
        <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
          <div className="flex-shrink-0">
            <div className="w-24 h-24 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 text-4xl font-bold border-2 border-slate-200 uppercase">
              {student.name ? student.name[0] : "?"}
            </div>
          </div>
          <div className="flex-1 text-center md:text-left w-full">
            <h1 className="text-3xl font-bold text-slate-900">{student.name}</h1>
            <p className="text-sm text-slate-600 mt-1">
              <span className="font-semibold text-slate-800">
                {rel}: {student.father_name || student.parent_name || "-"}
              </span>
              <span className="mx-2">|</span>{" "}
              <span className="font-semibold text-slate-800">
                Roll No: {student.roll_no}
              </span>
              <span className="mx-2">|</span> Class {student.class_name} -{" "}
              {student.section}
              <span className="mx-2">|</span> Admission No:{" "}
              {student.admission_number}
              <span className="mx-2">|</span> Status:{" "}
              <span
                className={`font-medium ${
                  student.status === "Active" ? "text-green-600" : "text-slate-500"
                }`}
              >
                {student.status}
              </span>
            </p>
            <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-100 flex flex-wrap gap-6">
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">
                  Father ({rel})
                </p>
                <p className="text-sm font-medium text-slate-800">
                  {student.father_name || student.parent_name || "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">
                  Gender
                </p>
                <p className="text-sm font-medium text-slate-800">
                  {student.gender || "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">
                  Mother
                </p>
                <p className="text-sm font-medium text-slate-800">
                  {student.mother_name || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">
                  Primary Phone
                </p>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-slate-800">
                    {student.parent_phone || "-"}
                  </p>
                  {student.parent_phone && (
                    <a
                      href={waLink(
                        student.parent_phone,
                        waText,
                        settings.whatsapp_country_code
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleWaClick}
                      className="vm-header-wa text-green-600 hover:text-green-700"
                      title="WhatsApp" aria-label="WhatsApp"
                    >
                      <i className="fa-brands fa-whatsapp text-lg" />
                    </a>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">
                  Parent Email
                </p>
                <p className="text-sm font-medium text-slate-800">
                  {student.parent_email || ""}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">
                  Opening Dues
                </p>
                <p className="text-sm font-medium text-slate-800">
                  {inr(student.opening_dues)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">
                  Net Balance Due
                </p>
                <p
                  className={`text-sm font-medium ${
                    financial.balance > 0
                      ? "text-red-600 font-bold"
                      : financial.balance < 0
                      ? "text-green-600 font-bold"
                      : "text-slate-800"
                  }`}
                >
                  {signedInr(financial.balance)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">
                  Monthly Tuition
                </p>
                <p className="text-sm font-medium text-slate-800">
                  {student.monthly_tuition_fee === null ||
                  student.monthly_tuition_fee === undefined
                    ? "Class Default"
                    : inr(student.monthly_tuition_fee)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">
                  Transportation
                </p>
                <p className="text-sm font-medium text-slate-800">
                  {student.transportation_opt_in || "No"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        id="fuzen-student-tabs-nav"
        className="fuzen-html-div border-b border-slate-200 mb-6"
      >
        <nav className="flex space-x-8">
          {[
            ["overview", "Overview"],
            ["attendance", "Attendance"],
            ["fees", "Fees"],
            ["marks", "Marks"],
            ["timetable", "Timetable"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              id={`tab-btn-${key}`}
              className={`tab-btn border-b-2 py-4 px-1 text-sm font-medium ${
                tab === key
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      <div id="fuzen-student-tabs-content" className="fuzen-html-div">
        <div
          id="tab-content-overview"
          className={`tab-content fuzen-html-div bg-white border border-slate-200 rounded-xl shadow-sm p-6 ${
            tab === "overview" ? "block" : "hidden"
          }`}
        >
          <h2 className="text-xl font-semibold text-slate-800 mb-4">
            Student Overview
          </h2>
          <form id="fuzen-student-edit-form" onSubmit={saveStudent} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-115">
                  Student Name
                </label>
                <input id="studentdetailclient-field-115"
                  type="text"
                  value={form.name}
                  onChange={(e) => updateForm("name", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-114">
                  Roll Number
                </label>
                <input id="studentdetailclient-field-114"
                  type="text"
                  value={form.roll_no}
                  onChange={(e) => updateForm("roll_no", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-113">
                  Class
                </label>
                <select id="studentdetailclient-field-113"
                  value={form.class_name}
                  onChange={(e) => updateForm("class_name", e.target.value)}
                  className={inputClass}
                >
                  {classOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-112">
                  Section
                </label>
                <input id="studentdetailclient-field-112"
                  type="text"
                  value={form.section}
                  onChange={(e) => updateForm("section", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-111">
                  Admission Number
                </label>
                <input id="studentdetailclient-field-111"
                  type="text"
                  value={form.admission_number}
                  onChange={(e) => updateForm("admission_number", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-110">
                  Father&apos;s Name
                </label>
                <input id="studentdetailclient-field-110"
                  type="text"
                  value={form.father_name}
                  onChange={(e) => updateForm("father_name", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-109">
                  Opening Dues (₹)
                </label>
                <input id="studentdetailclient-field-109"
                  type="number"
                  step="0.01"
                  value={form.opening_dues}
                  onChange={(e) => updateForm("opening_dues", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-108">
                  Monthly Tuition Fee (₹)
                </label>
                <input id="studentdetailclient-field-108"
                  type="number"
                  step="0.01"
                  value={form.monthly_tuition_fee}
                  onChange={(e) => updateForm("monthly_tuition_fee", e.target.value)}
                  placeholder="Class default rate"
                  className={inputClass}
                />
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Student-specific monthly fee. Blank = class default.
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-107">
                  Transportation Facility
                </label>
                <select id="studentdetailclient-field-107"
                  value={form.transportation_opt_in}
                  onChange={(e) =>
                    updateForm("transportation_opt_in", e.target.value)
                  }
                  className={inputClass}
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-106">
                  Transportation Fee (₹ / month)
                </label>
                <input id="studentdetailclient-field-106"
                  type="number"
                  step="0.01"
                  value={form.transportation_fee}
                  onChange={(e) => updateForm("transportation_fee", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-105">
                  Date of Birth
                </label>
                <DateInput id="studentdetailclient-field-105"
                  value={form.date_of_birth}
                  onChange={(e) => updateForm("date_of_birth", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-104">
                  Gender
                </label>
                <select id="studentdetailclient-field-104"
                  value={form.gender}
                  onChange={(e) => updateForm("gender", e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select...</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-103">
                  Blood Group
                </label>
                <input id="studentdetailclient-field-103"
                  type="text"
                  value={form.blood_group}
                  onChange={(e) => updateForm("blood_group", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-102">
                  Status
                </label>
                <select id="studentdetailclient-field-102"
                  value={form.status}
                  onChange={(e) => updateForm("status", e.target.value)}
                  className={inputClass}
                >
                  <option value="Active">Active</option>
                  <option value="Graduated">Graduated</option>
                  <option value="Left">Left</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdetailclient-field-101">
                  Address
                </label>
                <input id="studentdetailclient-field-101"
                  type="text"
                  value={form.address}
                  onChange={(e) => updateForm("address", e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm focus:ring-4 focus:ring-blue-300"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>

        <div
          id="tab-content-attendance"
          className={`tab-content fuzen-html-div bg-white border border-slate-200 rounded-xl shadow-sm p-6 ${
            tab === "attendance" ? "block" : "hidden"
          }`}
        >
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold text-slate-800">Attendance Record</h2>
            <div className="bg-blue-50 text-blue-700 px-4 py-2 rounded-lg font-medium text-sm">
              Year to date: {yearStats.pct}%{" "}
              <span className="text-xs font-normal">
                ({yearStats.marked} days marked)
              </span>
            </div>
          </div>
          {renderCalendar()}
        </div>

        <div
          id="tab-content-fees"
          className={`tab-content fuzen-html-div ${tab === "fees" ? "block" : "hidden"}`}
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 mb-6">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-xl font-semibold text-slate-800">
                  Fee Ledger &amp; Balances
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {student.name} • {rel}: {student.father_name || "-"} • Class{" "}
                  {student.class_name}-{student.section}
                </p>
              </div>
              <Link
                href="/a/fee-management?tab=fuzen-tab-collect"
                className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm"
              >
                Collect Fee
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500 uppercase font-semibold">
                  Total Due
                </div>
                <div className="text-lg font-bold text-slate-800">
                  {inr(financial.total_due)}
                </div>
                {financial.opening_due > 0 && (
                  <div className="text-[11px] text-amber-700">
                    Incl. {inr(financial.opening_due)} opening
                  </div>
                )}
              </div>
              <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-lg">
                <div className="text-xs text-emerald-700 uppercase font-semibold">
                  Concession Waived
                </div>
                <div className="text-lg font-bold text-emerald-800">
                  {inr(financial.concession)}
                </div>
                <div className="text-[11px] text-emerald-600">
                  Permanently deducted
                </div>
              </div>
              <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg">
                <div className="text-xs text-blue-700 uppercase font-semibold">
                  Total Paid
                </div>
                <div className="text-lg font-bold text-blue-800">
                  {inr(financial.paid)}
                </div>
                <div className="text-[11px] text-blue-600">
                  {financial.receipt_count} receipt(s)
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500 uppercase font-semibold">
                  Net Balance Due
                </div>
                <div
                  className={`text-lg font-bold ${
                    financial.balance > 0 ? "text-red-600" : "text-slate-800"
                  }`}
                >
                  {signedInr(financial.balance)}
                </div>
                <div className="text-[11px] text-slate-500">
                  {financial.balance > 0
                    ? "Pending payment"
                    : financial.balance < 0
                    ? "Advance credit"
                    : "Fully Paid"}
                </div>
              </div>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left table-auto">
                <thead className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider">
                  <tr>
                    <th className="px-4 py-3 border-b border-slate-200">Fee Type</th>
                    <th className="px-4 py-3 border-b border-slate-200">Period</th>
                    <th className="px-4 py-3 border-b border-slate-200">Due Date</th>
                    <th className="px-4 py-3 border-b border-slate-200 text-right">Due</th>
                    <th className="px-4 py-3 border-b border-slate-200 text-right">
                      Concession
                    </th>
                    <th className="px-4 py-3 border-b border-slate-200 text-right">
                      Paid
                    </th>
                    <th className="px-4 py-3 border-b border-slate-200 text-right">
                      Balance
                    </th>
                    <th className="px-4 py-3 border-b border-slate-200">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {financial.opening_due > 0 && (
                    <tr className="border-b border-amber-100 bg-amber-50/50">
                      <td className="px-4 py-3 text-sm text-amber-900 font-medium">
                        <i className="fa-solid fa-clock-rotate-left mr-1" /> Opening Dues
                      </td>
                      <td className="px-4 py-3 text-sm text-amber-800">Prior Balance</td>
                      <td className="px-4 py-3 text-sm text-amber-800">-</td>
                      <td className="px-4 py-3 text-sm text-amber-900 text-right font-medium">
                        {inr(financial.opening_due)}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700 text-right">-</td>
                      <td className="px-4 py-3 text-sm text-slate-700 text-right">-</td>
                      <td className="px-4 py-3 text-sm text-amber-900 text-right font-medium">
                        {inr(financial.opening_due)}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                          Opening
                        </span>
                      </td>
                    </tr>
                  )}
                  {feeRows.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100">
                      <td className="px-4 py-3 text-sm text-slate-800 font-medium">
                        {r.fee_type_name}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {r.period_label || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {r.due_date ? dmy(r.due_date) : "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-800 text-right">
                        {inr(r.amount_due + r.late_fee)}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700 text-right">
                        {r.concession_amount > 0 ? inr(r.concession_amount) : "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700 text-right">
                        {r.amount_paid > 0 ? inr(r.amount_paid) : "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-800 text-right">
                        {inr(r.balance)}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium ${statusChip(
                            r.status
                          )}`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(financial.opening_due > 0 || feeRows.length > 0) && (
                    <tr className="bg-slate-50 font-semibold">
                      <td className="px-4 py-3 text-sm" colSpan={3}>
                        {totalRowLabel}
                      </td>
                      <td className="px-4 py-3 text-sm text-right">
                        {inr(financial.total_due)}
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-emerald-700">
                        {financial.concession > 0
                          ? `-${inr(financial.concession)}`
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-right">
                        {inr(financial.paid)}
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-slate-800">
                        {signedInr(financial.balance)}
                      </td>
                      <td />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold text-slate-800">Receipts</h2>
              <div className="text-xs text-slate-500">
                {student.name} ({rel}: {student.father_name || "-"})
              </div>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left table-auto">
                <thead className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider">
                  <tr>
                    <th className="px-4 py-3 border-b border-slate-200">Receipt No</th>
                    <th className="px-4 py-3 border-b border-slate-200">Date</th>
                    <th className="px-4 py-3 border-b border-slate-200 text-right">
                      Concession
                    </th>
                    <th className="px-4 py-3 border-b border-slate-200 text-right">
                      Amount Paid
                    </th>
                    <th className="px-4 py-3 border-b border-slate-200">Mode / Ref</th>
                    <th className="px-4 py-3 border-b border-slate-200 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr
                      key={p.id}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 text-sm font-medium text-slate-700">
                        {p.receipt_no}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {dmy(p.payment_date)}
                      </td>
                      <td className="px-4 py-3 text-sm text-emerald-700 text-right font-medium">
                        {p.concession > 0 ? `-${inr(p.concession)}` : "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700 text-right font-semibold">
                        {inr(p.amount)}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {p.payment_method}
                        {p.reference_no ? ` (${p.reference_no})` : ""}
                      </td>
                      {receiptActions(p)}
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-sm text-slate-500"
                      >
                        No receipts yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div
          id="tab-content-marks"
          className={`tab-content fuzen-html-div bg-white border border-slate-200 rounded-xl shadow-sm p-6 ${
            tab === "marks" ? "block" : "hidden"
          }`}
        >
          <h2 className="text-xl font-semibold text-slate-800 mb-6">Examination Marks</h2>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left table-auto">
              <thead className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider">
                <tr>
                  <th className="px-6 py-3 border-b border-slate-200">Exam</th>
                  <th className="px-6 py-3 border-b border-slate-200">Subjects</th>
                  <th className="px-6 py-3 border-b border-slate-200">Total</th>
                  <th className="px-6 py-3 border-b border-slate-200">% · Grade</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td
                    colSpan={4}
                    className="px-6 py-8 text-center text-sm text-slate-500"
                  >
                    No marks entered yet.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div
          id="tab-content-timetable"
          className={`tab-content fuzen-html-div bg-white border border-slate-200 rounded-xl shadow-sm p-6 ${
            tab === "timetable" ? "block" : "hidden"
          }`}
        >
          <h2 className="text-xl font-semibold text-slate-800 mb-6">Class Timetable</h2>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left table-auto">
              <thead className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider">
                <tr>
                  <th className="px-6 py-3 border-b border-slate-200">Day</th>
                  <th className="px-6 py-3 border-b border-slate-200">Period</th>
                  <th className="px-6 py-3 border-b border-slate-200">Time</th>
                  <th className="px-6 py-3 border-b border-slate-200">Subject</th>
                  <th className="px-6 py-3 border-b border-slate-200">Teacher</th>
                </tr>
              </thead>
              <tbody>
                {slots.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="px-6 py-3 text-sm text-slate-700">{s.day}</td>
                    <td className="px-6 py-3 text-sm text-slate-700">
                      {s.period_number}
                    </td>
                    <td className="px-6 py-3 text-sm text-slate-700">
                      {s.start_time} - {s.end_time}
                    </td>
                    <td className="px-6 py-3 text-sm text-slate-700">
                      {s.subject}
                    </td>
                    <td className="px-6 py-3 text-sm text-slate-700">
                      {s.teacher}
                    </td>
                  </tr>
                ))}
                {slots.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-8 text-center text-sm text-slate-500"
                    >
                      No timetable slots found for this class.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
