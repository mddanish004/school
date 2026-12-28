"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { apiRequest, showLoading } from "@/lib/client";
import {
  dmy,
  fillTemplate,
  inr,
  relationLabel,
  todayISO,
  waLink,
} from "@/lib/format";
import { LEVELS, SECTIONS, type Settings, type StudentFinancial } from "@/lib/types";
import { useModalA11y } from "@/lib/useModalA11y";

type Props = {
  settings: Settings;
  students: StudentFinancial[];
  attendancePct: Record<string, number | null>;
  classLevels: string[];
};

type FormState = {
  name: string;
  admission_number: string;
  class_name: string;
  section: string;
  roll_no: string;
  status: string;
  date_of_birth: string;
  gender: string;
  father_name: string;
  mother_name: string;
  parent_phone: string;
  secondary_phone: string;
  parent_email: string;
  blood_group: string;
  admission_date: string;
  previous_school: string;
  opening_dues: string;
  monthly_tuition_fee: string;
  transportation_opt_in: string;
  transportation_fee: string;
  academic_year: string;
  address: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  admission_number: "",
  class_name: "",
  section: "",
  roll_no: "",
  status: "Active",
  date_of_birth: "",
  gender: "",
  father_name: "",
  mother_name: "",
  parent_phone: "",
  secondary_phone: "",
  parent_email: "",
  blood_group: "",
  admission_date: "",
  previous_school: "",
  opening_dues: "0",
  monthly_tuition_fee: "",
  transportation_opt_in: "No",
  transportation_fee: "0",
  academic_year: "2026-27",
  address: "",
};

function feeStatusClass(status: string) {
  switch (status) {
    case "Paid":
      return "bg-green-100 text-green-800 border-green-200";
    case "Overdue":
      return "bg-red-100 text-red-800 border-red-200";
    case "No Dues":
      return "bg-slate-100 text-slate-700 border-slate-200";
    default:
      return "bg-yellow-100 text-yellow-800 border-yellow-200";
  }
}

const inputClass =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5";

export default function StudentDirectoryClient({
  settings,
  students,
  attendancePct,
  classLevels,
}: Props) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterSection, setFilterSection] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterFee, setFilterFee] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const studentModalRef = useModalA11y<HTMLDivElement>(modalOpen, () =>
    setModalOpen(false)
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const classOptions = useMemo(() => {
    const out: string[] = [];
    for (const lvl of LEVELS) {
      if (classLevels.includes(lvl)) out.push(lvl);
    }
    for (const lvl of classLevels) if (!out.includes(lvl)) out.push(lvl);
    return out;
  }, [classLevels]);

  const nextAdmission = useMemo(() => {
    let max = 0;
    for (const s of students) {
      if (/^\d+$/.test(s.admission_number || "")) {
        max = Math.max(max, Number(s.admission_number));
      }
    }
    return String(max + 1);
  }, [students]);

  const searchStrings = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of students) {
      map.set(
        s.id,
        [s.name, s.father_name || s.parent_name, s.roll_no || "", s.admission_number || "", s.parent_phone || "", s.mother_name || ""]
          .join(" ")
          .toLowerCase()
      );
    }
    return map;
  }, [students]);

  const visible = useMemo(() => {
    const q = search.toLowerCase();
    return students.filter((s) => {
      const hay = searchStrings.get(s.id) || "";
      const matchSearch = hay.includes(q);
      const matchClass =
        filterClass === "" ||
        String(s.class_name).replace(/(st|nd|rd|th)$/i, "") === filterClass;
      const matchSection = filterSection === "" || s.section === filterSection;
      const matchFee = filterFee === "" || s.fee_status === filterFee;
      const matchStatus = !filterStatus || s.status === filterStatus;
      return matchSearch && matchClass && matchSection && matchFee && matchStatus;
    });
  }, [students, search, filterClass, filterSection, filterStatus, filterFee, searchStrings]);

  function openAdd() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, academic_year: settings.current_academic_year || "2026-27" });
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(s: StudentFinancial) {
    setEditingId(s.id);
    setForm({
      name: s.name || "",
      admission_number: s.admission_number || "",
      class_name: s.class_name || "",
      section: s.section || "",
      roll_no: s.roll_no || "",
      status: s.status || "Active",
      date_of_birth: s.date_of_birth || "",
      gender: s.gender || "",
      father_name: s.father_name || "",
      mother_name: s.mother_name || "",
      parent_phone: s.parent_phone || "",
      secondary_phone: s.secondary_phone || "",
      parent_email: s.parent_email || "",
      blood_group: s.blood_group || "",
      admission_date: s.admission_date || "",
      previous_school: s.previous_school || "",
      opening_dues: s.opening_dues != null ? String(s.opening_dues) : "0",
      monthly_tuition_fee:
        s.monthly_tuition_fee === null || s.monthly_tuition_fee === undefined
          ? ""
          : String(s.monthly_tuition_fee),
      transportation_opt_in: s.transportation_opt_in || "No",
      transportation_fee: s.transportation_fee != null ? String(s.transportation_fee) : "0",
      academic_year: s.academic_year || "2026-27",
      address: s.address || "",
    });
    setFormError("");
    setModalOpen(true);
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function saveStudent(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const err: string[] = [];
    if (!form.name.trim()) err.push("Student name is required.");
    if (!form.class_name || !form.section) err.push("Pick a class and section.");
    const phone = String(form.parent_phone || "").replace(/\D/g, "");
    if (phone.length < 10) err.push("Enter a 10-digit parent phone number.");
    let adm = String(form.admission_number || "").trim();
    if (!editingId && !adm) adm = nextAdmission;
    if (
      adm &&
      students.some((s) => s.id !== editingId && String(s.admission_number) === adm)
    ) {
      err.push(`Admission number ${adm} is already used.`);
    }
    if (err.length) {
      setFormError(err.join(" "));
      return;
    }
    setSaving(true);
    showLoading(true);
    const res = await apiRequest(
      editingId ? `/api/students/${editingId}` : "/api/students",
      {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify({ ...form, admission_number: adm, parent_phone: phone }),
      }
    );
    showLoading(false);
    setSaving(false);
    if (!res.ok || res.data.status === "error") {
      setFormError(res.data.message || "Could not save.");
      return;
    }
    setModalOpen(false);
    router.refresh();
  }

  async function deleteStudent(s: StudentFinancial) {
    if (!confirm(`Delete student ${s.name}? This cannot be undone.`)) return;
    showLoading(true);
    const res = await apiRequest(`/api/students/${s.id}`, { method: "DELETE" });
    showLoading(false);
    if (!res.ok) {
      alert("An error occurred while deleting.");
      return;
    }
    router.refresh();
  }

  async function exportExcel() {
    if (!visible.length) {
      alert("No students to export.");
      return;
    }
    showLoading(true);
    try {
      const XLSX = await import("xlsx");
      const rows = visible.map((s) => ({
        "Admission No": s.admission_number,
        Name: s.name,
        Class: s.class_name,
        Section: s.section,
        "Roll No": s.roll_no || "",
        Status: s.status,
        "Father Name": s.father_name || "",
        "Mother Name": s.mother_name || "",
        "Opening Dues": Number(s.opening_dues) || 0,
        "Monthly Tuition Fee":
          s.monthly_tuition_fee === null || s.monthly_tuition_fee === undefined
            ? "Class Default"
            : Number(s.monthly_tuition_fee),
        Transportation: s.transportation_opt_in || "No",
        "Transportation Fee": Number(s.transportation_fee) || 0,
        "Parent Phone": s.parent_phone || "",
        "Parent Email": s.parent_email || "",
        "Date of Birth": dmy(s.date_of_birth),
        Gender: s.gender || "",
        "Fee Status": s.fee_status,
        "Outstanding Dues": s.balance > 0 ? s.balance : 0,
        "Attendance % (month)": attendancePct[s.id] ?? "",
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Students");
      XLSX.writeFile(wb, `students_${dmy(todayISO()).replace(/\//g, "-")}.xlsx`);
    } catch {
      alert("Could not load the Excel library. Check your internet connection and try again.");
    }
    showLoading(false);
  }

  function handleWhatsApp(s: StudentFinancial) {
    void fillTemplate("reminder", {}, settings);
    apiRequest("/api/notify", {
      method: "POST",
      body: JSON.stringify({ docname: "Students", id: s.id }),
    }).catch(() => {});
  }

  return (
    <div className="ui-page">
      <div className="fuzen-html-div" id="fuzen-student-directory-header">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900" id="fuzen-editable-title">
              Student Directory
            </h1>
            <p className="text-sm text-slate-600 mt-1" id="fuzen-editable-subtitle">
              Manage student records, view attendance, track fees, and perform exports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/a/attendance-entry"
              className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm flex items-center gap-2"
            >
              <i className="fa-solid fa-clipboard-check text-indigo-600" /> Mark Attendance
            </Link>
            <Link
              href="/a/import_students"
              className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm flex items-center gap-2"
            >
              <i className="fa-solid fa-file-excel text-green-600" /> Import from Excel
            </Link>
            <button
              type="button"
              onClick={exportExcel}
              className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm flex items-center gap-2"
            >
              <i className="fa-solid fa-download text-blue-600" /> Export to Excel
            </button>
            <button
              type="button"
              onClick={openAdd}
              className="bg-blue-700 hover:bg-blue-800 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm focus:ring-4 focus:ring-blue-300 flex items-center gap-2"
            >
              <i className="fa-solid fa-plus" /> Add Student
            </button>
          </div>
        </div>
      </div>

      <div className="fuzen-html-div" id="fuzen-student-directory-filters">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            <div className="md:col-span-2">
              <input
                type="text"
                id="search-students"
                aria-label="Search students"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by student name, father's name, or roll no..."
                className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 outline-none transition-[border-color,box-shadow]"
              />
            </div>
            <div>
              <select
                id="filter-class"
                aria-label="Filter by class"
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className={inputClass}
              >
                <option value="">All Classes</option>
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <select
                id="filter-section"
                aria-label="Filter by section"
                value={filterSection}
                onChange={(e) => setFilterSection(e.target.value)}
                className={inputClass}
              >
                <option value="">All Sections</option>
                {SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <select
                id="filter-status"
                aria-label="Filter by student status"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className={inputClass}
              >
                <option value="">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Graduated">Graduated</option>
                <option value="Left">Left</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
            <div>
              <select
                id="filter-fee-status"
                aria-label="Filter by fee status"
                value={filterFee}
                onChange={(e) => setFilterFee(e.target.value)}
                className={inputClass}
              >
                <option value="">All Fee Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Due">Due</option>
                <option value="Overdue">Overdue</option>
                <option value="No Dues">No Dues</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="fuzen-html-div" id="fuzen-student-directory-table-container">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 z-10">
                <tr>
                  <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200 w-16">
                    Photo
                  </th>
                  <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                    Name
                  </th>
                  <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                    Class-Sec
                  </th>
                  <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                    Roll No
                  </th>
                  <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                    Parent Phone
                  </th>
                  <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200 text-center">
                    Fee Status
                  </th>
                  <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200 text-center">
                    Att. %
                  </th>
                  <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody id="student-table-body">
                {visible.map((s) => {
                  const rel = relationLabel(s.gender, "S/O or D/O");
                  const waText = `Dear parent of ${s.name} (Class ${s.class_name}-${s.section}), `;
                  const pct = attendancePct[s.id];
                  return (
                    <tr
                      key={s.id}
                      className="border-b border-slate-100 hover:bg-slate-50 transition-colors student-row"
                    >
                      <td className="px-6 py-4">
                        <div className="w-10 h-10 rounded-full bg-slate-200 border-2 border-slate-300 flex items-center justify-center text-slate-500 text-lg">
                          <i className="fa-solid fa-user" />
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-semibold text-slate-900">{s.name}</div>
                        <div className="text-xs text-slate-600 font-medium mt-0.5">
                          {rel}: {s.father_name || s.parent_name || "-"} | Roll:{" "}
                          {s.roll_no || "N/A"}{" "}
                          <span className="text-slate-400">
                            ({s.gender || "N/A"})
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          Adm: {s.admission_number || "-"}
                        </div>
                        {s.monthly_tuition_fee !== null &&
                          s.monthly_tuition_fee !== undefined &&
                          s.monthly_tuition_fee > 0 && (
                            <div className="text-[11px] text-blue-700 font-medium mt-0.5">
                              <i className="fa-solid fa-tag mr-1" />
                              Tuition: {inr(s.monthly_tuition_fee)}/mo
                            </div>
                          )}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700 font-medium">
                        {s.class_name} - {s.section}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {s.roll_no || ""}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {s.parent_phone || ""}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${feeStatusClass(
                            s.fee_status
                          )}`}
                        >
                          {s.fee_status}
                        </span>
                        {s.balance > 0 && (
                          <div className="text-[11px] font-semibold text-rose-600 mt-0.5">
                            {inr(s.balance)}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center text-sm text-slate-700">
                        {pct === null || pct === undefined ? "-" : `${pct}%`}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700 text-right space-x-3 whitespace-nowrap">
                        <Link
                          href={`/a/student-details/id/${s.id}`}
                          className="text-slate-500 hover:text-slate-800 transition-colors"
                          title="View" aria-label="View student"
                        >
                          <i className="fa-solid fa-eye text-lg" />
                        </Link>
                        <Link
                          href={`/a/attendance-entry?class_name=${encodeURIComponent(
                            s.class_name
                          )}&section=${encodeURIComponent(s.section)}`}
                          className="text-indigo-500 hover:text-indigo-700 transition-colors"
                          title="Mark Attendance" aria-label="Mark attendance"
                        >
                          <i className="fa-solid fa-calendar-check text-lg" />
                        </Link>
                        <a
                          href={waLink(s.parent_phone, waText, settings.whatsapp_country_code)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleWhatsApp(s)}
                          className="text-green-500 hover:text-green-700 transition-colors"
                          title="WhatsApp Parent" aria-label="Message parent on WhatsApp"
                        >
                          <i className="fa-brands fa-whatsapp text-lg" />
                        </a>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="text-blue-600 hover:text-blue-800 transition-colors"
                          title="Edit" aria-label="Edit student"
                        >
                          <i className="fa-solid fa-pen-to-square text-lg" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStudent(s)}
                          className="text-red-600 hover:text-red-800 transition-colors"
                          title="Delete" aria-label="Delete student"
                        >
                          <i className="fa-solid fa-trash text-lg" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {visible.length === 0 && (
                  <tr id="no-students-row">
                    <td colSpan={8} className="px-6 py-10 text-center">
                      <p className="text-sm font-medium text-slate-900">
                        No students match your search or filters.
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Try a different search, or clear the filters to see everyone.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setFilterClass("");
                          setFilterSection("");
                          setFilterStatus("");
                          setFilterFee("");
                        }}
                        className="ui-btn ui-btn-sm mt-4"
                      >
                        Clear filters
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div
          id="studentModal"
          className="fixed inset-0 flex items-center justify-center bg-slate-900/50 z-[900]"
        >
          <div
            ref={studentModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="studentModalTitle"
            tabIndex={-1}
            className="ui-dialog-panel bg-white rounded-xl shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto m-4"
          >
            <form id="studentForm" onSubmit={saveStudent}>
              <div className="flex justify-between items-center px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
                <h3 className="text-xl font-bold text-slate-900" id="studentModalTitle">
                  {editingId ? "Edit Student" : "Add New Student"}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close dialog"
                  className="ui-icon-btn ui-btn ui-btn-ghost"
                >
                  <i className="fa-solid fa-times text-lg" aria-hidden="true" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-94">
                      Student Name *
                    </label>
                    <input id="studentdirectoryclient-field-94"
                      type="text"
                      name="name"
                      value={form.name}
                      onChange={(e) => update("name", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-93">
                      Admission Number
                    </label>
                    <input id="studentdirectoryclient-field-93"
                      type="text"
                      name="admission_number"
                      value={form.admission_number}
                      onChange={(e) => update("admission_number", e.target.value)}
                      placeholder={`Auto: ${nextAdmission}`}
                      className={inputClass}
                    />
                    <p className="text-xs text-slate-500 mt-1">
                      Leave blank to use the next number ({nextAdmission}).
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-92">
                      Class *
                    </label>
                    <select id="studentdirectoryclient-field-92"
                      name="class_name"
                      value={form.class_name}
                      onChange={(e) => update("class_name", e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select Class</option>
                      {classOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      {form.class_name && !classOptions.includes(form.class_name) && (
                        <option value={form.class_name}>{form.class_name}</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-91">
                      Section *
                    </label>
                    <select id="studentdirectoryclient-field-91"
                      name="section"
                      value={form.section}
                      onChange={(e) => update("section", e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select Section</option>
                      {SECTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-90">
                      Roll Number
                    </label>
                    <input id="studentdirectoryclient-field-90"
                      type="text"
                      name="roll_no"
                      value={form.roll_no}
                      onChange={(e) => update("roll_no", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-89">
                      Status
                    </label>
                    <select id="studentdirectoryclient-field-89"
                      name="status"
                      value={form.status}
                      onChange={(e) => update("status", e.target.value)}
                      className={inputClass}
                    >
                      <option value="Active">Active</option>
                      <option value="Graduated">Graduated</option>
                      <option value="Left">Left</option>
                      <option value="Failed">Failed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-88">
                      Date of Birth
                    </label>
                    <input id="studentdirectoryclient-field-88"
                      type="date"
                      name="date_of_birth"
                      value={form.date_of_birth}
                      onChange={(e) => update("date_of_birth", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-87">
                      Gender
                    </label>
                    <select id="studentdirectoryclient-field-87"
                      name="gender"
                      value={form.gender}
                      onChange={(e) => update("gender", e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select...</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-86">
                      Father Name
                    </label>
                    <input id="studentdirectoryclient-field-86"
                      type="text"
                      name="father_name"
                      value={form.father_name}
                      onChange={(e) => update("father_name", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-85">
                      Mother Name
                    </label>
                    <input id="studentdirectoryclient-field-85"
                      type="text"
                      name="mother_name"
                      value={form.mother_name}
                      onChange={(e) => update("mother_name", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-84">
                      Primary Phone (parent) *
                    </label>
                    <input id="studentdirectoryclient-field-84"
                      type="tel"
                      name="parent_phone"
                      value={form.parent_phone}
                      onChange={(e) => update("parent_phone", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-83">
                      Secondary Phone
                    </label>
                    <input id="studentdirectoryclient-field-83"
                      type="tel"
                      name="secondary_phone"
                      value={form.secondary_phone}
                      onChange={(e) => update("secondary_phone", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-82">
                      Parent Email
                    </label>
                    <input id="studentdirectoryclient-field-82"
                      type="email"
                      name="parent_email"
                      value={form.parent_email}
                      onChange={(e) => update("parent_email", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-81">
                      Blood Group
                    </label>
                    <input id="studentdirectoryclient-field-81"
                      type="text"
                      name="blood_group"
                      value={form.blood_group}
                      onChange={(e) => update("blood_group", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-80">
                      Admission Date
                    </label>
                    <input id="studentdirectoryclient-field-80"
                      type="date"
                      name="admission_date"
                      value={form.admission_date}
                      onChange={(e) => update("admission_date", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-79">
                      Previous School
                    </label>
                    <input id="studentdirectoryclient-field-79"
                      type="text"
                      name="previous_school"
                      value={form.previous_school}
                      onChange={(e) => update("previous_school", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-78">
                      Opening Dues (₹)
                    </label>
                    <input id="studentdirectoryclient-field-78"
                      type="number"
                      step="0.01"
                      name="opening_dues"
                      value={form.opening_dues}
                      onChange={(e) => update("opening_dues", e.target.value)}
                      placeholder="0"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-77">
                      Monthly Tuition Fee (₹)
                    </label>
                    <input id="studentdirectoryclient-field-77"
                      type="number"
                      step="0.01"
                      name="monthly_tuition_fee"
                      value={form.monthly_tuition_fee}
                      onChange={(e) => update("monthly_tuition_fee", e.target.value)}
                      placeholder="Class default rate"
                      className={inputClass}
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Specific fee for this student. Leave blank to use class rate.
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-76">
                      Transportation Facility
                    </label>
                    <select id="studentdirectoryclient-field-76"
                      name="transportation_opt_in"
                      value={form.transportation_opt_in}
                      onChange={(e) => update("transportation_opt_in", e.target.value)}
                      className={inputClass}
                    >
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>
                  <div id="fuzen-transport-fee-wrap">
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-75">
                      Transportation Fee (₹ / month)
                    </label>
                    <input id="studentdirectoryclient-field-75"
                      type="number"
                      step="0.01"
                      name="transportation_fee"
                      value={form.transportation_fee}
                      onChange={(e) => update("transportation_fee", e.target.value)}
                      placeholder="0"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-74">
                      Academic Year
                    </label>
                    <input id="studentdirectoryclient-field-74"
                      type="text"
                      name="academic_year"
                      value={form.academic_year}
                      onChange={(e) => update("academic_year", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-73">
                      Photo File
                    </label>
                    <input id="studentdirectoryclient-field-73"
                      type="file"
                      name="photo_file"
                      accept="image/*"
                      className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-1.5"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="studentdirectoryclient-field-72">
                      Address
                    </label>
                    <input id="studentdirectoryclient-field-72"
                      type="text"
                      name="address"
                      value={form.address}
                      onChange={(e) => update("address", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <p
                    id="studentFormError"
                    className={`md:col-span-2 text-sm text-red-600 ${formError ? "" : "hidden"}`}
                  >
                    {formError}
                  </p>
                </div>
              </div>
              <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3 sticky bottom-0 bg-white z-10">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm focus:ring-4 focus:ring-blue-300"
                >
                  Save Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
