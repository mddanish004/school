"use client";

import { useState } from "react";
import { apiRequest, showLoading } from "@/lib/client";
import { inr } from "@/lib/format";
import { LEVELS, type FeeType } from "@/lib/types";

const inputClass =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5";

type Props = {
  feeTypes: FeeType[];
  onChanged: (message: string) => void;
};

export default function StructureTab({ feeTypes, onChanged }: Props) {
  const [editingId, setEditingId] = useState("");
  const [name, setName] = useState("Tuition");
  const [className, setClassName] = useState("Play Group");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState("Monthly");
  const [dueDay, setDueDay] = useState("");
  const [lateFee, setLateFee] = useState("0");
  const [error, setError] = useState("");

  function resetForm() {
    setEditingId("");
    setName("Tuition");
    setClassName("Play Group");
    setAmount("");
    setFrequency("Monthly");
    setDueDay("");
    setLateFee("0");
    setError("");
  }

  function startEdit(ft: FeeType) {
    setEditingId(ft.id);
    setName(ft.name);
    setClassName(ft.class_name);
    setAmount(String(ft.amount));
    setFrequency(ft.frequency);
    setDueDay(ft.due_day === null || ft.due_day === undefined ? "" : String(ft.due_day));
    setLateFee(String(ft.late_fee_amount ?? 0));
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!(parseFloat(amount) > 0)) {
      setError("Enter an amount.");
      return;
    }
    if (dueDay) {
      const d = parseInt(dueDay, 10);
      if (d < 1 || d > 31) {
        setError("Due day must be 1 to 31.");
        return;
      }
    }
    setError("");
    showLoading(true);
    const payload = {
      name,
      class_name: className,
      amount: Number(amount),
      frequency,
      due_day: dueDay || null,
      late_fee_amount: Number(lateFee) || 0,
    };
    const res = await apiRequest(
      editingId ? `/api/fee-types/${editingId}` : "/api/fee-types",
      {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      }
    );
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      setError(res.data.message || "Could not save the fee type.");
      return;
    }
    const msg = editingId ? "Fee type updated." : "Fee type added.";
    resetForm();
    onChanged(msg);
  }

  async function copyToAll(ft: FeeType) {
    const existing = new Set(feeTypes.map((f) => `${f.name}|${f.class_name}`));
    const missing = LEVELS.filter((c) => !existing.has(`${ft.name}|${c}`));
    if (!missing.length) {
      alert(`${ft.name} already exists for every class.`);
      return;
    }
    if (
      !confirm(
        `Add ${ft.name} (${inr(ft.amount)}, ${ft.frequency}) to classes ${missing.join(", ")}?`
      )
    )
      return;
    showLoading(true);
    const res = await apiRequest("/api/fee-types/copy", {
      method: "POST",
      body: JSON.stringify({
        name: ft.name,
        amount: ft.amount,
        frequency: ft.frequency,
        due_day: ft.due_day,
        late_fee_amount: ft.late_fee_amount,
      }),
    });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert("Some copies failed. Reload and check the list.");
      return;
    }
    onChanged(`${ft.name} copied to ${missing.length} classes.`);
  }

  async function remove(ft: FeeType) {
    if (
      !confirm(
        `Delete fee type ${ft.name}? Ledger rows already generated stay.`
      )
    )
      return;
    showLoading(true);
    const res = await apiRequest(`/api/fee-types/${ft.id}`, { method: "DELETE" });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert("Error deleting record.");
      return;
    }
    onChanged("Fee type deleted.");
  }

  const classOptions = [...LEVELS, "All"];
  if (className && !classOptions.includes(className)) classOptions.push(className);

  return (
    <div className="fuzen-html-div tab-content block" id="fuzen-tab-structure">
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 mb-6">
        <h2 className="text-xl font-semibold text-slate-800 mb-4" id="fee-type-form-title">
          {editingId ? "Edit Fee Type" : "Add Fee Type"}
        </h2>
        <form
          id="fuzen-fee-type-form"
          onSubmit={submit}
          className="grid grid-cols-2 md:grid-cols-8 gap-4 items-end"
        >
          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="structuretab-field-10">Name</label>
            <select id="structuretab-field-10"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            >
              {["Tuition", "Transport", "Lab", "Activity", "Exam", "Admission", "Other"].map(
                (n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                )
              )}
              {!["Tuition", "Transport", "Lab", "Activity", "Exam", "Admission", "Other"].includes(
                name
              ) && <option value={name}>{name}</option>}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="structuretab-field-9">Class</label>
            <select id="structuretab-field-9"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              className={inputClass}
            >
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c === "All" ? "All Classes" : c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="structuretab-field-8">
              Amount (₹)
            </label>
            <input id="structuretab-field-8"
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="structuretab-field-7">
              Frequency
            </label>
            <select id="structuretab-field-7"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className={inputClass}
            >
              {["Monthly", "Quarterly", "Term", "Annual", "One-time"].map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="structuretab-field-6">
              Due day
            </label>
            <input id="structuretab-field-6"
              type="number"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              placeholder="e.g. 10"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="structuretab-field-5">
              Late fee (₹)
            </label>
            <input id="structuretab-field-5"
              type="number"
              step="0.01"
              value={lateFee}
              onChange={(e) => setLateFee(e.target.value)}
              placeholder="0"
              className={inputClass}
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="bg-blue-700 hover:bg-blue-800 text-white px-4 py-2.5 rounded-lg text-sm font-medium shadow-sm w-full"
            >
              {editingId ? "Save" : "Add Type"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="bg-white border border-slate-200 text-slate-700 px-3 py-2.5 rounded-lg text-sm font-medium"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        {error && (
          <p role="alert" className="text-sm text-red-600 mt-3">
            {error}
          </p>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm">
        <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-slate-800">
            Current Fee Structure
          </h2>
          <p className="text-xs text-slate-500">
            Fee types stay in place for the next academic year; edit amounts here
            when they change. Use <i className="fa-solid fa-copy mx-0.5" /> on a
            row to copy it to every class.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                  Fee Name
                </th>
                <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                  Class
                </th>
                <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                  Amount
                </th>
                <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                  Frequency
                </th>
                <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                  Due day
                </th>
                <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                  Late fee
                </th>
                <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {feeTypes.map((ft) => (
                <tr key={ft.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4 text-sm font-medium text-slate-800">{ft.name}</td>
                  <td className="px-6 py-4 text-sm text-slate-700">{ft.class_name}</td>
                  <td className="px-6 py-4 text-sm text-slate-800 font-medium">
                    {inr(ft.amount)}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-700">{ft.frequency}</td>
                  <td className="px-6 py-4 text-sm text-slate-700">
                    {ft.due_day ?? "-"}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-700">
                    {ft.late_fee_amount > 0 ? inr(ft.late_fee_amount) : "-"}
                  </td>
                  <td className="px-6 py-4 text-sm text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(ft)}
                        title="Edit"
                        className="text-blue-600 hover:text-blue-800 px-1.5"
                      >
                        <i className="fa-solid fa-edit" />
                      </button>
                      <button
                        type="button"
                        onClick={() => copyToAll(ft)}
                        title="Copy to all classes"
                        className="text-slate-600 hover:text-slate-800 px-1.5"
                      >
                        <i className="fa-solid fa-copy" />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(ft)}
                        title="Delete"
                        className="text-red-600 hover:text-red-800 px-1.5"
                      >
                        <i className="fa-solid fa-trash" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {feeTypes.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-sm text-slate-500">
                    No fee types configured yet.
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
