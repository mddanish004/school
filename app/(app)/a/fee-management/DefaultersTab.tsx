"use client";

import { useMemo } from "react";
import {
  apiRequest,
  copyText,
  sendPdfOnWhatsApp,
  showLoading,
} from "@/lib/client";
import {
  amt,
  dmy,
  fillTemplate,
  inr,
  phoneDigits,
  todayISO,
} from "@/lib/format";
import type { Settings, StudentFinancial } from "@/lib/types";

type Props = {
  financials: StudentFinancial[];
  settings: Settings;
  onBill: (student: StudentFinancial) => void;
};

export default function DefaultersTab({
  financials,
  settings,
  onBill,
}: Props) {
  const defaulters = useMemo(
    () =>
      financials
        .filter((s) => s.balance > 0.005)
        .sort((a, b) => b.balance - a.balance),
    [financials]
  );
  const total = defaulters.reduce((sum, s) => sum + s.balance, 0);

  async function copyAllNumbers() {
    if (!defaulters.length) {
      alert("No defaulter numbers to copy.");
      return;
    }
    const phones = defaulters
      .map((s) => s.parent_phone)
      .filter(Boolean)
      .map((p) => phoneDigits(p, settings.whatsapp_country_code));
    const ok = await copyText(phones.join(", "));
    if (ok) alert(`Copied ${phones.length} numbers.`);
    else alert("Failed to copy numbers.");
  }

  async function exportExcel() {
    if (!defaulters.length) {
      alert("No defaulters to export.");
      return;
    }
    showLoading(true);
    try {
      const XLSX = await import("xlsx");
      const rows = defaulters.map((s) => ({
        Student: s.name,
        Father: s.father_name || s.parent_name || "",
        Roll: s.roll_no || "",
        Class: `${s.class_name}-${s.section}`,
        Phone: s.parent_phone || "",
        Balance: s.balance,
        "Due since": s.earliest_due ? dmy(s.earliest_due) : "",
        "Days overdue": 0,
      }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Defaulters");
      XLSX.writeFile(wb, `defaulters_${dmy(todayISO()).replace(/\//g, "-")}.xlsx`);
    } catch {
      alert("Could not load the Excel library.");
    }
    showLoading(false);
  }

  function sendBill(s: StudentFinancial) {
    const msg = fillTemplate(
      "reminder",
      {
        balance: amt(s.balance),
        student_name: s.name,
        class: `${s.class_name}-${s.section}`,
        due_date: dmy(s.earliest_due) || "-",
      },
      settings
    );
    void sendPdfOnWhatsApp({
      pdfUrl: `/api/fees/bills/${s.id}/pdf`,
      filename: `Fee_Bill_${dmy(todayISO()).replace(/\//g, "-")}_${s.name.replace(/\s+/g, "_")}.pdf`,
      phone: s.parent_phone,
      countryCode: settings.whatsapp_country_code,
      message: msg,
    });
    apiRequest("/api/notify", {
      method: "POST",
      body: JSON.stringify({ docname: "Students", id: s.id }),
    }).catch(() => {});
  }

  // Always show 0 days overdue; dates are only meaningful once periodic dues
  // with due dates are generated.
  void 0;

  return (
    <div className="fuzen-html-div tab-content block" id="fuzen-tab-defaulters">
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-800">Defaulters List</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {defaulters.length} student{defaulters.length === 1 ? "" : "s"} have
              pending balances, total {inr(total)}.
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              onClick={copyAllNumbers}
              className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-lg text-sm font-medium shadow-sm flex items-center gap-1.5"
            >
              <i className="fa-solid fa-copy text-slate-500" /> Copy all numbers
            </button>
            <button
              type="button"
              onClick={exportExcel}
              className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-lg text-sm font-medium shadow-sm flex items-center gap-1.5"
            >
              <i className="fa-solid fa-file-excel text-green-600" /> Export Excel
            </button>
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                {[
                  "Student & Identification",
                  "Father's Name & Phone",
                  "Balance",
                  "Due Since",
                  "Days Overdue",
                  "Action",
                ].map((h, i) => (
                  <th
                    key={h}
                    className={`bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-4 py-3 border-b border-slate-200 ${
                      i === 2 ? "text-right" : i >= 3 ? "text-center" : ""
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {defaulters.map((s) => {
                const isFemale =
                  String(s.gender || "").toLowerCase() === "female" ||
                  String(s.gender || "").toLowerCase() === "girl";
                const rel = s.gender ? (isFemale ? "D/O" : "S/O") : "S/O or D/O";
                return (
                  <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="text-sm font-semibold text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">
                        Class: {s.class_name}-{s.section} | Roll: {s.roll_no || "-"}
                      </div>
                      {s.opening_due > 0 && (
                        <div className="text-[11px] text-amber-700 mt-0.5">
                          Opening dues: {inr(s.opening_due)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-slate-800">
                        {s.father_name || s.parent_name || "-"}
                      </div>
                      <div className="text-xs text-slate-500">{s.parent_phone || "-"}</div>
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-bold text-red-600">
                      {inr(s.balance)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500 text-center">
                      {s.earliest_due ? dmy(s.earliest_due) : "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500 text-center">-</td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onBill(s)}
                          title={`Fee Bill for ${s.name} ${rel}: ${
                            s.father_name || s.parent_name || "-"
                          }`}
                          className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 p-1.5 rounded-lg"
                        >
                          <i className="fa-solid fa-file-invoice text-slate-500" />
                        </button>
                        {s.parent_phone ? (
                          <button
                            type="button"
                            onClick={() => sendBill(s)}
                            title="Send fee bill PDF on WhatsApp"
                            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1"
                          >
                            <i className="fa-brands fa-whatsapp" /> WhatsApp
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">No phone</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {defaulters.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    No defaulters — all dues are cleared.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
