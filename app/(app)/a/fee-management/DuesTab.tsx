"use client";

import { useMemo, useState } from "react";
import { apiRequest, showLoading, toast } from "@/lib/client";
import { defaultTuitionFor } from "@/lib/finance";
import { inr } from "@/lib/format";
import {
  LEVELS,
  SECTIONS,
  type FeeType,
  type StudentFinancial,
} from "@/lib/types";
import DateInput from "@/components/DateInput";

type Props = {
  financials: StudentFinancial[];
  feeTypes: FeeType[];
  initialSub: string;
  onChanged: (message: string) => void;
};

const inputClass =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5";
const cellInputClass =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg px-2.5 py-1.5 w-32 focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500";

export default function DuesTab({
  financials,
  feeTypes,
  initialSub,
  onChanged,
}: Props) {
  const [sub, setSub] = useState(
    initialSub === "opening" ? "opening" : "generate"
  );
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [selectedFeeTypes, setSelectedFeeTypes] = useState<string[]>([]);
  const [periodLabel, setPeriodLabel] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [duesError, setDuesError] = useState("");

  const [stfSearch, setStfSearch] = useState("");
  const [stfClass, setStfClass] = useState("");
  const [stfSection, setStfSection] = useState("");
  const [stfVals, setStfVals] = useState<Record<string, string>>({});
  const [stfSavingId, setStfSavingId] = useState<string | null>(null);
  const [stfSavingAll, setStfSavingAll] = useState(false);

  const [odSearch, setOdSearch] = useState("");
  const [odClass, setOdClass] = useState("");
  const [odSection, setOdSection] = useState("");
  const [odVals, setOdVals] = useState<Record<string, string>>({});
  const [odSavingId, setOdSavingId] = useState<string | null>(null);
  const [odSavingAll, setOdSavingAll] = useState(false);

  const sorted = useMemo(
    () => [...financials].sort((a, b) => a.name.localeCompare(b.name)),
    [financials]
  );

  const classComboOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: { value: string; label: string }[] = [];
    for (const lvl of LEVELS) {
      for (const sec of SECTIONS) {
        const key = `${lvl}|${sec}`;
        if (seen.has(key)) continue;
        if (financials.some((s) => s.class_name === lvl && s.section === sec)) {
          seen.add(key);
          out.push({ value: key, label: `${lvl} - ${sec}` });
        }
      }
    }
    return out;
  }, [financials]);

  const odTotal = useMemo(() => {
    let total = 0;
    let count = 0;
    for (const s of financials) {
      if (s.opening_dues > 0) {
        total += Number(s.opening_dues) || 0;
        count++;
      }
    }
    return { total, count };
  }, [financials]);

  function stfValue(s: StudentFinancial) {
    return (
      stfVals[s.id] ??
      (s.monthly_tuition_fee === null || s.monthly_tuition_fee === undefined
        ? ""
        : String(s.monthly_tuition_fee))
    );
  }
  function stfOrig(s: StudentFinancial) {
    return s.monthly_tuition_fee === null || s.monthly_tuition_fee === undefined
      ? ""
      : String(s.monthly_tuition_fee);
  }
  function odValue(s: StudentFinancial) {
    return odVals[s.id] ?? String(s.opening_dues ?? 0);
  }
  function odOrig(s: StudentFinancial) {
    return String(s.opening_dues ?? 0);
  }

  const stfRows = useMemo(() => {
    const q = stfSearch.toLowerCase();
    return sorted.filter((s) => {
      const hay = `${s.name} ${s.admission_number} ${s.father_name} ${s.roll_no}`.toLowerCase();
      return (
        hay.includes(q) &&
        (!stfClass || s.class_name === stfClass) &&
        (!stfSection || s.section === stfSection)
      );
    });
  }, [sorted, stfSearch, stfClass, stfSection]);

  const odRows = useMemo(() => {
    const q = odSearch.toLowerCase();
    return sorted.filter((s) => {
      const hay = `${s.name} ${s.admission_number} ${s.father_name} ${s.roll_no}`.toLowerCase();
      return (
        hay.includes(q) &&
        (!odClass || s.class_name === odClass) &&
        (!odSection || s.section === odSection)
      );
    });
  }, [sorted, odSearch, odClass, odSection]);

  async function generateDues(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    if (!selectedClasses.length) errs.push("Select at least one class.");
    if (!selectedFeeTypes.length) errs.push("Select at least one fee type.");
    if (!periodLabel.trim()) errs.push("Enter a period.");
    if (errs.length) {
      setDuesError(errs.join(" "));
      return;
    }
    setDuesError("");
    showLoading(true);
    const res = await apiRequest("/api/fees/generate-dues", {
      method: "POST",
      body: JSON.stringify({
        class_sections: selectedClasses,
        fee_type_ids: selectedFeeTypes,
        period_label: periodLabel,
        due_date: dueDate,
      }),
    });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      setDuesError(res.data.message || "Generate Dues failed.");
      return;
    }
    setPeriodLabel("");
    setDueDate("");
    setSelectedClasses([]);
    setSelectedFeeTypes([]);
    onChanged(res.data.message || "Dues generated.");
  }

  async function saveTuitionOne(s: StudentFinancial) {
    const value = stfValue(s);
    setStfSavingId(s.id);
    const res = await apiRequest(`/api/students/${s.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        monthly_tuition_fee: value.trim() === "" ? null : Number(value),
      }),
    });
    setStfSavingId(null);
    if (!res.ok || res.data.status === "error") {
      alert("Failed to save tuition fee.");
      return;
    }
    toast("Saved", "success");
    onChanged("");
  }

  async function saveAllTuition() {
    const changed = sorted.filter((s) => {
      const cur = stfValue(s).trim();
      const orig = stfOrig(s).trim();
      if (cur === orig) return false;
      if (cur === "" && orig === "") return false;
      return true;
    });
    if (!changed.length) {
      alert("No modified tuition fees to save. Change some values first.");
      return;
    }
    setStfSavingAll(true);
    showLoading(true);
    let ok = 0;
    for (const s of changed) {
      const value = stfValue(s);
      const res = await apiRequest(`/api/students/${s.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          monthly_tuition_fee: value.trim() === "" ? null : Number(value),
        }),
      });
      if (res.ok) ok++;
    }
    showLoading(false);
    setStfSavingAll(false);
    onChanged(`Successfully updated tuition fees for ${ok} students.`);
  }

  async function saveOpeningOne(s: StudentFinancial) {
    const value = Number(odValue(s)) || 0;
    if (value < 0) {
      alert("Opening dues cannot be negative.");
      return;
    }
    setOdSavingId(s.id);
    const res = await apiRequest(`/api/students/${s.id}`, {
      method: "PATCH",
      body: JSON.stringify({ opening_dues: value }),
    });
    setOdSavingId(null);
    if (!res.ok || res.data.status === "error") {
      alert("Failed to save opening dues for this student.");
      return;
    }
    toast("Saved", "success");
    onChanged("");
  }

  async function saveAllOpening() {
    const changed = sorted.filter((s) => {
      const cur = Number(odValue(s)) || 0;
      const orig = Number(odOrig(s)) || 0;
      return Math.abs(cur - orig) > 0.001;
    });
    if (!changed.length) {
      alert("No modified opening dues to save. Change student dues first.");
      return;
    }
    setOdSavingAll(true);
    showLoading(true);
    let ok = 0;
    for (const s of changed) {
      const res = await apiRequest(`/api/students/${s.id}`, {
        method: "PATCH",
        body: JSON.stringify({ opening_dues: Math.max(0, Number(odValue(s)) || 0) }),
      });
      if (res.ok) ok++;
    }
    showLoading(false);
    setOdSavingAll(false);
    onChanged(`Successfully saved opening dues for ${ok} students.`);
  }

  const subBtn = (active: boolean) =>
    `subtab-dues-btn px-4 py-2 rounded-lg text-sm font-medium ${
      active
        ? "bg-blue-50 text-blue-700 border border-blue-200"
        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
    }`;

  return (
    <div className="fuzen-html-div tab-content block" id="fuzen-tab-dues">
      <div className="flex flex-wrap items-center gap-2 mb-6 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setSub("generate")}
          className={subBtn(sub === "generate")}
        >
          <i className="fa-solid fa-file-invoice mr-1.5" /> Generate Periodic Dues
        </button>
        <button
          type="button"
          onClick={() => setSub("tuition")}
          className={subBtn(sub === "tuition")}
        >
          <i className="fa-solid fa-user-tag mr-1.5" /> Student Monthly Tuition Fees
        </button>
        <button
          type="button"
          onClick={() => setSub("opening")}
          className={subBtn(sub === "opening")}
        >
          <i className="fa-solid fa-clock-rotate-left mr-1.5" /> Manual Opening Dues Entry
        </button>
      </div>

      {sub === "generate" && (
        <div id="subview-generate-dues" className="subview-dues-panel">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 max-w-2xl mx-auto">
            <h2 className="text-2xl font-semibold text-slate-800 mb-2">
              Generate Dues
            </h2>
            <p className="text-sm text-slate-600 mb-4">
              Creates one ledger row per active student for each fee type set for
              that student&apos;s class. Transportation fees are only applied to
              students who opted in. Running it again for the same period does not
              create duplicates.
            </p>
            <form id="fuzen-generate-dues-form" onSubmit={generateDues} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="duestab-field-4">
                  Target Classes
                </label>
                <select id="duestab-field-4"
                  multiple
                  value={selectedClasses}
                  onChange={(e) =>
                    setSelectedClasses(
                      Array.from(e.target.selectedOptions).map((o) => o.value)
                    )
                  }
                  className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5 h-32"
                >
                  {LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      Class {lvl} (all sections)
                    </option>
                  ))}
                  {classComboOptions.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1">
                  Hold Ctrl/Cmd to select multiple
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="duestab-field-3">
                  Fee Types
                </label>
                <select id="duestab-field-3"
                  multiple
                  value={selectedFeeTypes}
                  onChange={(e) =>
                    setSelectedFeeTypes(
                      Array.from(e.target.selectedOptions).map((o) => o.value)
                    )
                  }
                  className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5 h-32"
                >
                  {feeTypes.map((ft) => (
                    <option key={ft.id} value={ft.id}>
                      {ft.name} ({inr(ft.amount)}, class {ft.class_name}, {ft.frequency})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="duestab-field-2">
                    Period (e.g. April 2026, Term 1)
                  </label>
                  <input id="duestab-field-2"
                    type="text"
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="duestab-field-1">
                    Due Date
                  </label>
                  <DateInput id="duestab-field-1"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={inputClass}
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Blank = this month on the fee type&apos;s due day.
                  </p>
                </div>
              </div>
              {duesError && (
                <p id="dues-error" className="text-sm text-red-600">
                  {duesError}
                </p>
              )}
              <div className="pt-2">
                <button
                  type="submit"
                  className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm w-full"
                >
                  <i className="fa-solid fa-cogs mr-2" /> Generate Dues
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {sub === "tuition" && (
        <div id="subview-tuition-fees" className="subview-dues-panel">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
            <div className="flex flex-col lg:flex-row justify-between lg:items-center mb-6 gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-800">
                  Student Monthly Tuition Fees Management
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Assign specific monthly tuition fees per student to override
                  standard class-wise tuition rates. Blank values use the class
                  default.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  id="stf-btn-save-all"
                  onClick={saveAllTuition}
                  disabled={stfSavingAll}
                  className="bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm flex items-center gap-1.5"
                >
                  <i className="fa-solid fa-floppy-disk" /> Save All Changed Tuition Fees
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-4">
              <input
                type="text"
                value={stfSearch}
                onChange={(e) => setStfSearch(e.target.value)}
                placeholder="Search student name, roll, father..."
                className="col-span-1 sm:col-span-2 bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5"
              />
              <select
                value={stfClass}
                onChange={(e) => setStfClass(e.target.value)}
                className={inputClass}
              >
                <option value="">All Classes</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    Class {l}
                  </option>
                ))}
              </select>
              <select
                value={stfSection}
                onChange={(e) => setStfSection(e.target.value)}
                className={inputClass}
              >
                <option value="">All Sections</option>
                {SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    Section {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left border-collapse" id="stf-table">
                <thead>
                  <tr>
                    {[
                      "Admission No",
                      "Student Name & Father",
                      "Class",
                      "Class Default Rate",
                      "Assigned Monthly Tuition (₹)",
                      "Action",
                    ].map((h, idx) => (
                      <th
                        key={h}
                        className={`bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-4 py-3 border-b border-slate-200 ${
                          idx === 3 ? "text-right" : idx === 4 ? "text-center" : idx === 5 ? "text-right" : ""
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody id="stf-tbody">
                  {stfRows.map((s) => {
                    const def = defaultTuitionFor(s.class_name, feeTypes);
                    return (
                      <tr
                        key={s.id}
                        className="border-b border-slate-100 hover:bg-slate-50 stf-row"
                      >
                        <td className="px-4 py-3 text-sm font-medium text-slate-700">
                          {s.admission_number}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-sm font-semibold text-slate-900">
                            {s.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            S/O: {s.father_name || s.parent_name || "-"} | Roll:{" "}
                            {s.roll_no || "-"}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-700">
                          {s.class_name} - {s.section}
                        </td>
                        <td className="px-4 py-3 text-sm text-right font-medium text-slate-500">
                          {inr(def)}/mo
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="inline-flex items-center justify-center">
                            <span className="text-sm text-slate-500 mr-1.5 font-medium">₹</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder={String(def)}
                              value={stfValue(s)}
                              onChange={(e) =>
                                setStfVals((prev) => ({
                                  ...prev,
                                  [s.id]: e.target.value,
                                }))
                              }
                              className={cellInputClass}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => saveTuitionOne(s)}
                            disabled={stfSavingId === s.id}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium shadow-sm transition-colors inline-flex items-center gap-1"
                          >
                            <i
                              className={`fa-solid ${
                                stfSavingId === s.id ? "fa-spinner fa-spin" : "fa-floppy-disk"
                              }`}
                            />{" "}
                            <span>Save</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {sub === "opening" && (
        <div id="subview-opening-dues" className="subview-dues-panel">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
            <div className="flex flex-col lg:flex-row justify-between lg:items-center mb-6 gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-800">
                  Opening Dues / Previous Fee Dues Entry
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Manually enter and write previous fee dues for students
                  individually or in bulk. Values immediately synchronize dues
                  ledgers and balances.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="text-xs bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg text-slate-700">
                  Total Opening Dues:{" "}
                  <span id="od-total-dues" className="font-bold text-slate-900">
                    {inr(odTotal.total)}
                  </span>{" "}
                  (<span id="od-total-count">{odTotal.count}</span> students)
                </div>
                <button
                  type="button"
                  id="od-btn-save-all"
                  onClick={saveAllOpening}
                  disabled={odSavingAll}
                  className="bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm flex items-center gap-1.5"
                >
                  <i className="fa-solid fa-floppy-disk" /> Save All Changed Opening Dues
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-4">
              <input
                type="text"
                value={odSearch}
                onChange={(e) => setOdSearch(e.target.value)}
                placeholder="Search student name, admission no, father, roll..."
                className="col-span-1 sm:col-span-2 bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5"
              />
              <select
                value={odClass}
                onChange={(e) => setOdClass(e.target.value)}
                className={inputClass}
              >
                <option value="">All Classes</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    Class {l}
                  </option>
                ))}
              </select>
              <select
                value={odSection}
                onChange={(e) => setOdSection(e.target.value)}
                className={inputClass}
              >
                <option value="">All Sections</option>
                {SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    Section {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left border-collapse" id="od-table">
                <thead>
                  <tr>
                    {[
                      "Admission No",
                      "Student Name & Father",
                      "Class",
                      "Current Opening Dues",
                      "Previous / Opening Dues (₹)",
                      "Action",
                    ].map((h, idx) => (
                      <th
                        key={h}
                        className={`bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-4 py-3 border-b border-slate-200 ${
                          idx === 3 ? "text-right" : idx === 4 ? "text-center" : idx === 5 ? "text-right" : ""
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody id="od-tbody">
                  {odRows.map((s) => (
                    <tr
                      key={s.id}
                      className="border-b border-slate-100 hover:bg-slate-50 od-row"
                    >
                      <td className="px-4 py-3 text-sm font-medium text-slate-700">
                        {s.admission_number}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-semibold text-slate-900">
                          {s.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          S/O: {s.father_name || s.parent_name || "-"} | Roll:{" "}
                          {s.roll_no || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {s.class_name} - {s.section}
                      </td>
                      <td className="px-4 py-3 text-sm text-right font-medium text-slate-800 od-current-display">
                        {inr(s.opening_dues)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex items-center justify-center">
                          <span className="text-sm text-slate-500 mr-1.5 font-medium">₹</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={odValue(s)}
                            onChange={(e) =>
                              setOdVals((prev) => ({
                                ...prev,
                                [s.id]: e.target.value,
                              }))
                            }
                            className={cellInputClass}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => saveOpeningOne(s)}
                          disabled={odSavingId === s.id}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium shadow-sm transition-colors inline-flex items-center gap-1"
                        >
                          <i
                            className={`fa-solid ${
                              odSavingId === s.id ? "fa-spinner fa-spin" : "fa-floppy-disk"
                            }`}
                          />{" "}
                          <span>Save</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
