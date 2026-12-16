"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { statusChipForFee } from "@/lib/finance";
import { inr, signedInr } from "@/lib/format";
import {
  LEVELS,
  SECTIONS,
  type FeeType,
  type StudentFinancial,
} from "@/lib/types";

type Props = {
  financials: StudentFinancial[];
  feeTypes: FeeType[];
  onCollect: (student: StudentFinancial) => void;
  onBill: (student: StudentFinancial) => void;
  onPurchase: (student: StudentFinancial) => void;
};

const selectClass =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5";

export default function CollectTab({
  financials,
  feeTypes,
  onCollect,
  onBill,
  onPurchase,
}: Props) {
  const [search, setSearch] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterSection, setFilterSection] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const searchMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of financials) {
      map.set(
        s.id,
        `${s.name} ${s.father_name || s.parent_name || ""} ${s.roll_no || ""} ${s.parent_phone || ""}`.toLowerCase()
      );
    }
    return map;
  }, [financials]);

  const rows = useMemo(() => {
    const q = search.toLowerCase();
    return financials.filter((s) => {
      const hay = searchMap.get(s.id) || "";
      return (
        hay.includes(q) &&
        (!filterClass || s.class_name === filterClass) &&
        (!filterSection || s.section === filterSection) &&
        (!filterStatus || s.collect_status === filterStatus)
      );
    });
  }, [financials, search, filterClass, filterSection, filterStatus, searchMap]);

  // Avoid unused-var lint warnings while keeping the prop available for future rates.
  void feeTypes;

  return (
    <div className="fuzen-html-div tab-content block" id="fuzen-tab-collect">
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
        <div className="flex flex-col lg:flex-row justify-between lg:items-center mb-6 gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-800">
              Fee Ledgers &amp; Collection
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Displays Student Name, Father&apos;s Name, Roll Number, and Opening Dues
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full lg:w-auto">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, father, roll..."
              className="col-span-2 sm:col-span-1 bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5"
            />
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className={selectClass}
            >
              <option value="">All classes</option>
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <select
              value={filterSection}
              onChange={(e) => setFilterSection(e.target.value)}
              className={selectClass}
            >
              <option value="">All sections</option>
              {SECTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className={selectClass}
            >
              <option value="">All statuses</option>
              {["Unpaid", "Partial", "Overdue", "Paid", "Advance", "No Dues"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left border-collapse" id="collect-table">
            <thead>
              <tr>
                {[
                  "Student Identification",
                  "Class",
                  "Total Due",
                  "Concession",
                  "Total Paid",
                  "Balance",
                  "Status",
                  "Actions",
                ].map((h, i) => (
                  <th
                    key={h}
                    className={`bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-4 py-3 border-b border-slate-200 ${
                      i >= 2 && i <= 5 ? "text-right" : i === 7 ? "text-right" : ""
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const isFemale =
                  String(s.gender || "").toLowerCase() === "female" ||
                  String(s.gender || "").toLowerCase() === "girl";
                const rel = s.gender ? (isFemale ? "D/O" : "S/O") : "S/O or D/O";
                return (
                  <tr
                    key={s.id}
                    className="border-b border-slate-100 hover:bg-slate-50 search-row"
                    data-status={s.collect_status}
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/a/student-details/id/${s.id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-blue-700"
                      >
                        {s.name}
                      </Link>
                      <div className="text-xs text-slate-600 font-medium">
                        {rel}:{" "}
                        <span className="text-slate-800">
                          {s.father_name || s.parent_name || "-"}
                        </span>{" "}
                        &nbsp;|&nbsp; Roll:{" "}
                        <span className="text-slate-800">{s.roll_no || "-"}</span>
                      </div>
                      {s.opening_due > 0 && (
                        <div className="text-[11px] text-amber-700 mt-0.5">
                          <i className="fa-solid fa-clock-rotate-left mr-1" />
                          Opening Dues: {inr(s.opening_due)}
                        </div>
                      )}
                      {s.monthly_tuition_fee !== null &&
                        s.monthly_tuition_fee !== undefined &&
                        s.monthly_tuition_fee > 0 && (
                          <div className="text-[11px] text-blue-700 font-medium mt-0.5">
                            <i className="fa-solid fa-tag mr-1" />
                            Tuition: {inr(s.monthly_tuition_fee)}/mo (Student Rate)
                          </div>
                        )}
                      {s.transportation_opt_in === "Yes" && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-sky-50 text-sky-700 mt-0.5">
                          <i className="fa-solid fa-bus mr-1" />
                          Transport Opt-in
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {s.class_name} - {s.section}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700 text-right">
                      {inr(s.total_due)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700 text-right">
                      {s.concession > 0 ? inr(s.concession) : "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-emerald-600 font-medium text-right">
                      {inr(s.paid)}
                    </td>
                    <td
                      className={`px-4 py-3 text-sm text-right ${
                        s.balance > 0 ? "text-red-600 font-bold" : "text-slate-700"
                      }`}
                    >
                      {signedInr(s.balance)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusChipForFee(
                          s.collect_status
                        )}`}
                      >
                        {s.collect_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onBill(s)}
                          className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 rounded-lg text-xs font-medium"
                          title="Fee Bill / Payment Reminder"
                        >
                          <i className="fa-solid fa-file-invoice mr-1 text-slate-500" />
                          Fee Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => onPurchase(s)}
                          className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-2.5 py-1.5 rounded-lg text-xs font-medium"
                          title="Bill Uniform & Books"
                        >
                          <i className="fa-solid fa-shirt mr-1" />
                          Items
                        </button>
                        <button
                          type="button"
                          onClick={() => onCollect(s)}
                          className="bg-blue-700 hover:bg-blue-800 text-white px-3 py-1.5 rounded-lg text-xs font-medium shadow-sm"
                        >
                          <i className="fa-solid fa-hand-holding-dollar mr-1" />
                          Collect
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">
                    No students match your criteria.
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
