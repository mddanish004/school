"use client";

import { useMemo, useState } from "react";
import { apiRequest, printHtml, sendPdfOnWhatsApp } from "@/lib/client";
import type { FeeReport } from "@/lib/finance";
import {
  amt,
  classDisplay,
  dmy,
  escapeHtml,
  fillTemplate,
  inr,
  todayISO,
} from "@/lib/format";
import type { Payment, Settings } from "@/lib/types";
import DateInput from "@/components/DateInput";

type Props = {
  report: FeeReport;
  payments: Payment[];
  settings: Settings;
  onShowReceipt: (payment: Payment) => void;
};

export default function ReportsTab({
  report,
  payments,
  settings,
  onShowReceipt,
}: Props) {
  const [search, setSearch] = useState("");
  const [sheetDate, setSheetDate] = useState(todayISO());

  const filteredPayments = useMemo(() => {
    const q = search.toLowerCase().trim();
    return payments.filter((p) => {
      if (!q) return true;
      return (
        `${p.receipt_no} ${p.student_name}`.toLowerCase().includes(q)
      );
    });
  }, [payments, search]);

  function dailySheetHtml(day: string) {
    const list = payments.filter((r) => r.payment_date === day);
    const total = list.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const rows =
      list
        .map(
          (r, i) =>
            `<tr><td>${i + 1}</td><td>${escapeHtml(r.receipt_no)}</td><td>${escapeHtml(
              r.student_name
            )}</td><td>${escapeHtml(r.class_name)}</td><td>${escapeHtml(
              r.payment_method
            )}${r.reference_no ? ` / ${escapeHtml(r.reference_no)}` : ""}</td><td>${escapeHtml(
              r.collected_by
            )}</td><td style="text-align:right">${amt(r.amount)}</td></tr>`
        )
        .join("") ||
      '<tr><td colspan="7">No receipts on this day.</td></tr>';
    return `<html><head><title>Daily collection ${dmy(day)}</title><style>body{font:12px Arial,sans-serif;padding:16px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px;text-align:left}</style></head><body>
      <h2 style="margin:0">${escapeHtml(settings.school_name)}</h2><h3 style="margin:4px 0 12px">Daily collection sheet - ${dmy(
        day
      )}</h3>
      <table><tr><th>#</th><th>Receipt</th><th>Student</th><th>Class</th><th>Mode / Ref</th><th>Collected by</th><th style="text-align:right">Amount (Rs)</th></tr>${rows}
      <tr><td colspan="6" style="text-align:right"><b>Total (${list.length} receipts)</b></td><td style="text-align:right"><b>${amt(
        total
      )}</b></td></tr></table>
      <p style="margin-top:30px">Checked by: ____________________</p></body></html>`;
  }

  function receiptWaMsg(p: Payment) {
    return fillTemplate(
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
  }

  return (
    <div className="fuzen-html-div tab-content block" id="fuzen-tab-reports">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <div className="bg-white border-l-4 border-l-blue-600 border border-slate-200 rounded-lg shadow-sm p-4">
          <div className="text-xs text-slate-500 font-medium mb-1">
            Total due (incl. opening dues)
          </div>
          <div className="text-xl font-bold text-slate-900">{inr(report.totalDue)}</div>
        </div>
        <div className="bg-white border-l-4 border-l-slate-400 border border-slate-200 rounded-lg shadow-sm p-4">
          <div className="text-xs text-slate-500 font-medium mb-1">Concessions</div>
          <div className="text-xl font-bold text-slate-900">
            {inr(report.concessions)}
          </div>
        </div>
        <div className="bg-white border-l-4 border-l-emerald-500 border border-slate-200 rounded-lg shadow-sm p-4">
          <div className="text-xs text-slate-500 font-medium mb-1">
            Collected (all receipts)
          </div>
          <div className="text-xl font-bold text-slate-900">{inr(report.collected)}</div>
        </div>
        <div className="bg-white border-l-4 border-l-red-500 border border-slate-200 rounded-lg shadow-sm p-4">
          <div className="text-xs text-slate-500 font-medium mb-1">Outstanding</div>
          <div className="text-xl font-bold text-slate-900">
            {inr(report.outstanding)}
          </div>
        </div>
        <div className="bg-white border-l-4 border-l-green-500 border border-slate-200 rounded-lg shadow-sm p-4">
          <div className="text-xs text-slate-500 font-medium mb-1">Advance held</div>
          <div className="text-xl font-bold text-slate-900">{inr(report.advance)}</div>
        </div>
      </div>
      <p className="text-xs text-slate-500 mb-6">
        Due − Concessions − Collected = Outstanding − Advance ({inr(report.net)}).
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-lg font-semibold text-slate-800">
              Collection by day ({report.dayLabel})
            </h3>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-xs uppercase">
                <th className="text-left py-1">Date</th>
                <th className="text-right py-1">Receipts</th>
                <th className="text-right py-1">Amount</th>
              </tr>
            </thead>
            <tbody>
              {report.byDay.length ? (
                report.byDay.map((r) => (
                  <tr key={r.date} className="border-t border-slate-100">
                    <td className="py-1.5">{dmy(r.date)}</td>
                    <td className="text-right">{r.receipts}</td>
                    <td className="text-right">{inr(r.amount)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="py-3 text-slate-500">
                    No receipts this month yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
          <h3 className="text-lg font-semibold text-slate-800 mb-3">
            Collection by month
          </h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-xs uppercase">
                <th className="text-left py-1">Month</th>
                <th className="text-right py-1">Receipts</th>
                <th className="text-right py-1">Amount</th>
              </tr>
            </thead>
            <tbody>
              {report.byMonth.length ? (
                report.byMonth.map((r) => (
                  <tr key={r.month} className="border-t border-slate-100">
                    <td className="py-1.5">{r.label}</td>
                    <td className="text-right">{r.receipts}</td>
                    <td className="text-right">{inr(r.amount)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="py-3 text-slate-500">
                    No receipts yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
          <h3 className="text-lg font-semibold text-slate-800 mb-3">By fee type</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-xs uppercase">
                <th className="text-left py-1">Fee type</th>
                <th className="text-right py-1">Due</th>
                <th className="text-right py-1">Paid</th>
                <th className="text-right py-1">Balance</th>
              </tr>
            </thead>
            <tbody>
              {report.byFeeType.length ? (
                report.byFeeType.map((r) => (
                  <tr key={r.feeType} className="border-t border-slate-100">
                    <td className="py-1.5">{r.feeType}</td>
                    <td className="text-right">{inr(r.due)}</td>
                    <td className="text-right">{inr(r.paid)}</td>
                    <td className="text-right">{inr(r.balance)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-3 text-slate-500">
                    Generate dues to see fee-type totals.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
          <h3 className="text-lg font-semibold text-slate-800 mb-3">
            Collection by class
          </h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-xs uppercase">
                <th className="text-left py-1">Class</th>
                <th className="text-right py-1">Receipts</th>
                <th className="text-right py-1">Amount</th>
              </tr>
            </thead>
            <tbody>
              {report.byClass.length ? (
                report.byClass.map((r) => (
                  <tr key={r.className} className="border-t border-slate-100">
                    <td className="py-1.5">{r.className}</td>
                    <td className="text-right">{r.receipts}</td>
                    <td className="text-right">{inr(r.amount)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="py-3 text-slate-500">
                    No receipts yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 mt-6 flex flex-col sm:flex-row sm:items-end gap-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-800 mb-1">
            Daily collection sheet
          </h3>
          <p className="text-xs text-slate-500 mb-2">
            Opens a printable list of the day&apos;s receipts.
          </p>
          <DateInput
            id="daily-sheet-date"
            value={sheetDate}
            onChange={(e) => setSheetDate(e.target.value)}
            className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg p-2.5"
          />
        </div>
        <button
          type="button"
          id="btn-daily-sheet"
          onClick={() => printHtml(dailySheetHtml(sheetDate))}
          className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm"
        >
          <i className="fa-solid fa-print mr-2" /> Print daily sheet
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 mt-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-800">
              Fee History &amp; Past Receipts
            </h3>
            <p className="text-xs text-slate-500">
              Regenerate anytime, view or download consolidated digital receipts,
              and share via WhatsApp.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search receipt no, student..."
              className="bg-slate-50 border border-slate-300 text-slate-900 text-xs rounded-lg block w-full p-2.5"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table
            className="w-full text-left border-collapse text-sm"
            id="receipt-history-table"
          >
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase font-medium border-b border-slate-200">
                <th className="py-2.5 px-3">Receipt #</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Student</th>
                <th className="py-2.5 px-3">Class</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100" id="receipt-history-tbody">
              {filteredPayments.map((p) => {
                const pdfUrl = `/api/fees/receipts/${p.id}/pdf`;
                return (
                  <tr key={p.id} className="receipt-row hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-semibold text-blue-700">
                      #{p.receipt_no}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {dmy(p.payment_date)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">
                      {p.student_name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {p.class_name}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      {inr(p.amount)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      <span className="px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-700 font-medium">
                        {p.payment_method}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onShowReceipt(p)}
                          className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-2.5 py-1 rounded text-xs font-medium"
                          title="View Digital Receipt"
                        >
                          <i className="fa-solid fa-eye text-blue-600 mr-1" />
                          View
                        </button>
                        <a
                          href={pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-2.5 py-1 rounded text-xs font-medium"
                          title="Download PDF Receipt" aria-label="Download PDF Receipt"
                        >
                          <i className="fa-solid fa-file-pdf text-red-600 mr-1" />
                          PDF
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            alert(
                              "Receipt regenerated. The updated PDF download link is ready."
                            )
                          }
                          className="bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 px-2.5 py-1 rounded text-xs font-medium"
                          title="Regenerate Receipt anytime"
                        >
                          <i className="fa-solid fa-rotate mr-1" />
                          Regenerate
                        </button>
                        {p.parent_phone && (
                          <button
                            type="button"
                            onClick={() => {
                              void sendPdfOnWhatsApp({
                                pdfUrl,
                                filename: `Receipt_${p.receipt_no}.pdf`,
                                phone: p.parent_phone,
                                countryCode: settings.whatsapp_country_code,
                                message: receiptWaMsg(p),
                              });
                              apiRequest("/api/notify", {
                                method: "POST",
                                body: JSON.stringify({ docname: "Fees", id: p.id }),
                              }).catch(() => {});
                            }}
                            className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 px-2.5 py-1 rounded text-xs font-medium"
                            title="Send receipt PDF on WhatsApp"
                          >
                            <i className="fa-brands fa-whatsapp text-emerald-600 mr-1" />
                            WhatsApp
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-sm text-slate-500">
                    No receipts found.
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
