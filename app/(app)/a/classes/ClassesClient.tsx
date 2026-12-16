"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { apiRequest, showLoading } from "@/lib/client";
import type { ClassRow, Settings } from "@/lib/types";
import { LEVELS, SECTIONS } from "@/lib/types";

type StudentMini = {
  id: string;
  name: string;
  roll_no: string;
  class_name: string;
  section: string;
  status: string;
};

type Props = {
  settings: Settings;
  classes: ClassRow[];
  students: StudentMini[];
  teachers: string[];
};

const inputClass =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5";
const editInputClass =
  "bg-white border border-slate-300 text-slate-900 text-sm rounded-md focus:ring-blue-500 focus:border-blue-500 block w-full p-1.5 outline-none transition-[border-color,box-shadow] shadow-sm";

function isFailedStatus(status: string) {
  const value = String(status || "").trim().toLowerCase();
  return value === "failed" || value === "fail";
}

export default function ClassesClient({
  settings,
  classes,
  students,
  teachers,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"classes" | "promotion">("classes");
  const [newLevel, setNewLevel] = useState("");
  const [newSection, setNewSection] = useState("A");
  const [newTeacher, setNewTeacher] = useState("");
  const [newOrder, setNewOrder] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRow, setEditRow] = useState<{
    class_level: string;
    section: string;
    class_teacher: string;
    display_order: string;
  } | null>(null);
  const [source, setSource] = useState("");
  const [target, setTarget] = useState("");
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const teacherOptions = useMemo(() => {
    const list = [""];
    for (const t of teachers) if (!list.includes(t)) list.push(t);
    return list;
  }, [teachers]);

  async function addClass(e: React.FormEvent) {
    e.preventDefault();
    if (!newLevel) {
      alert("Pick a class level.");
      return;
    }
    if (classes.some((c) => c.class_level === newLevel && c.section === newSection)) {
      alert(`Class ${newLevel}-${newSection} already exists.`);
      return;
    }
    showLoading(true);
    const res = await apiRequest("/api/classes", {
      method: "POST",
      body: JSON.stringify({
        class_level: newLevel,
        section: newSection,
        class_teacher: newTeacher,
        display_order: newOrder,
      }),
    });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert(res.data.message || "Failed to create Classes");
      return;
    }
    setNewLevel("");
    setNewSection("A");
    setNewTeacher("");
    setNewOrder("");
    router.refresh();
  }

  function startEdit(c: ClassRow) {
    setEditingId(c.id);
    setEditRow({
      class_level: c.class_level,
      section: c.section,
      class_teacher: c.class_teacher || "",
      display_order: String(c.display_order ?? ""),
    });
  }

  async function saveRow(c: ClassRow) {
    if (!editRow) return;
    showLoading(true);
    const res = await apiRequest(`/api/classes/${c.id}`, {
      method: "PUT",
      body: JSON.stringify({
        class_level: editRow.class_level,
        section: editRow.section,
        class_teacher: editRow.class_teacher,
        display_order: editRow.display_order,
      }),
    });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert(res.data.message || "Update error");
      return;
    }
    setEditingId(null);
    setEditRow(null);
    router.refresh();
  }

  async function deleteRow(c: ClassRow) {
    if (!confirm(`Delete class ${c.class_level} - ${c.section}? This cannot be undone.`)) return;
    showLoading(true);
    const res = await apiRequest(`/api/classes/${c.id}`, { method: "DELETE" });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert(res.data.message || "Delete error");
      return;
    }
    router.refresh();
  }

  const previewStudents = useMemo(() => {
    if (!source) return [];
    const [srcClass, srcSec] = source.split("|");
    return students.filter((s) => {
      const rawLvl = String(s.class_name || "").replace(/(st|nd|rd|th)$/i, "");
      const cmp = rawLvl.toLowerCase().replace(/[\s\-_.]/g, "");
      const normLvl = cmp === "playgroup" || cmp === "pg" ? "Play Group" : rawLvl;
      return (
        normLvl === srcClass &&
        s.section === srcSec &&
        s.status !== "Left" &&
        s.status !== "Graduated"
      );
    });
  }, [students, source]);

  const selectedStudents = useMemo(
    () =>
      previewStudents.filter(
        (s) => !isFailedStatus(s.status) && selectedIds.has(s.id)
      ),
    [previewStudents, selectedIds]
  );

  const promoError = useMemo(() => {
    if (target === "GRADUATE" && source.split("|")[0] !== "12")
      return "Only Class 12 can be marked Graduated.";
    if (source && target && source === target)
      return "Source and target are the same class.";
    if (
      source &&
      target &&
      target !== "GRADUATE" &&
      LEVELS.indexOf(target.split("|")[0]) < LEVELS.indexOf(source.split("|")[0])
    )
      return "Target class is lower than the source class.";
    return "";
  }, [source, target]);

  function loadPreview() {
    if (!source) {
      alert("Select a source class and section.");
      return;
    }
    setSelectedIds(
      new Set(
        previewStudents
          .filter((s) => !isFailedStatus(s.status))
          .map((s) => s.id)
      )
    );
    setPreviewLoaded(true);
  }

  function toggleStudent(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function executePromotion() {
    if (!target) {
      alert("Select a target class/section or the Graduate option.");
      return;
    }
    if (previewStudents.length === 0) {
      alert("No students available in preview to promote.");
      return;
    }
    if (selectedStudents.length === 0) {
      alert("Select at least one student to promote.");
      return;
    }
    if (promoError) return;
    if (
      !confirm(
        target === "GRADUATE"
          ? `Mark ${selectedStudents.length} students as Graduated?`
          : `Promote ${selectedStudents.length} students from ${source.replace("|", " - ")} to ${target.replace("|", " - ")}?`
      )
    )
      return;
    showLoading(true);
    const res = await apiRequest("/api/classes/promote", {
      method: "POST",
      body: JSON.stringify({
        source,
        target,
        studentIds: selectedStudents.map((s) => s.id),
      }),
    });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert(res.data.message || "Promotion failed.");
      return;
    }
    const returned = Number(res.data.count);
    const count = Number.isFinite(returned) ? returned : selectedStudents.length;
    alert(
      target === "GRADUATE"
        ? `${count} students marked Graduated.`
        : `${count} students moved.`
    );
    setPreviewLoaded(false);
    setSelectedIds(new Set());
    router.refresh();
  }

  return (
    <div className="ui-page" id="page-parent">
      <div className="w-full space-y-6">
        <div className="fuzen-html-div" id="fuzen-class-settings-header">
          <div>
            <h1 className="text-3xl font-bold text-slate-900" id="fuzen-classes-title">
              Academic Management
            </h1>
            <p className="text-sm text-slate-600 mt-2" id="fuzen-classes-subtitle">
              Manage classes, sections, and process year-end student promotions.
            </p>
          </div>
        </div>

        <div className="fuzen-html-div" id="fuzen-settings-tabs">
          <div className="border-b border-slate-200">
            <nav className="-mb-px flex space-x-8" aria-label="Tabs">
              <button
                onClick={() => setTab("classes")}
                id="tab-btn-classes"
                className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
                  tab === "classes"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                }`}
              >
                Classes &amp; Sections
              </button>
              <button
                onClick={() => setTab("promotion")}
                id="tab-btn-promotion"
                className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
                  tab === "promotion"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                }`}
              >
                Year-end Promotion
              </button>
            </nav>
          </div>
        </div>

        <div
          className="fuzen-html-div"
          id="fuzen-tab-classes"
          style={{ display: tab === "classes" ? undefined : "none" }}
        >
          <div className="fuzen-html-div" id="fuzen-create-class-block">
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 mb-6">
              <h2 className="text-xl font-semibold text-slate-800 mb-4">
                Add New Class
              </h2>
              <form
                id="fuzen-create-class-form"
                onSubmit={addClass}
                className="flex flex-wrap gap-4 items-end"
              >
                <div className="flex-1 min-w-[150px]">
                  <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="classesclient-field-100">
                    Class Level
                  </label>
                  <select id="classesclient-field-100"
                    name="class_level"
                    value={newLevel}
                    onChange={(e) => setNewLevel(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select</option>
                    {LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-[150px]">
                  <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="classesclient-field-99">
                    Section
                  </label>
                  <select id="classesclient-field-99"
                    name="section"
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    className={inputClass}
                  >
                    {SECTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="classesclient-field-98">
                    Class Teacher
                  </label>
                  <select id="classesclient-field-98"
                    name="class_teacher"
                    value={newTeacher}
                    onChange={(e) => setNewTeacher(e.target.value)}
                    className={inputClass}
                  >
                    {teacherOptions.map((t) => (
                      <option key={t} value={t}>
                        {t || "Not assigned"}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-[100px]">
                  <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="classesclient-field-97">
                    Display Order
                  </label>
                  <input id="classesclient-field-97"
                    type="number"
                    name="display_order"
                    value={newOrder}
                    onChange={(e) => setNewOrder(e.target.value)}
                    className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 outline-none transition-[border-color,box-shadow]"
                    placeholder="auto"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm focus:ring-4 focus:ring-blue-300"
                  >
                    <i className="fa-solid fa-plus mr-2" /> Add Class
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="fuzen-html-div" id="fuzen-classes-table-block">
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table
                  id="fuzen-classes-table"
                  className="w-full text-left border-collapse"
                >
                  <thead>
                    <tr>
                      <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                        Class Level
                      </th>
                      <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                        Section
                      </th>
                      <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                        Class Teacher
                      </th>
                      <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                        Students
                      </th>
                      <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                        Order
                      </th>
                      <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classes.map((c) => {
                      const editing = editingId === c.id && editRow;
                      return (
                        <tr
                          key={c.id}
                          className="hover:bg-slate-50 transition-colors"
                          data-id={c.id}
                        >
                          <td className="px-6 py-4 text-sm text-slate-700" data-field="class_level">
                            {editing ? (
                              <select
                                value={editRow!.class_level}
                                onChange={(e) =>
                                  setEditRow({ ...editRow!, class_level: e.target.value })
                                }
                                className={editInputClass}
                              >
                                {(LEVELS.includes(editRow!.class_level)
                                  ? LEVELS
                                  : [...LEVELS, editRow!.class_level]
                                ).map((l) => (
                                  <option key={l} value={l}>
                                    {l}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              c.class_level
                            )}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-700" data-field="section">
                            {editing ? (
                              <select
                                value={editRow!.section}
                                onChange={(e) =>
                                  setEditRow({ ...editRow!, section: e.target.value })
                                }
                                className={editInputClass}
                              >
                                {(SECTIONS.includes(editRow!.section)
                                  ? SECTIONS
                                  : [...SECTIONS, editRow!.section]
                                ).map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              c.section
                            )}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-700" data-field="class_teacher">
                            {editing ? (
                              <select
                                value={editRow!.class_teacher}
                                onChange={(e) =>
                                  setEditRow({
                                    ...editRow!,
                                    class_teacher: e.target.value,
                                  })
                                }
                                className={editInputClass}
                              >
                                {(teacherOptions.includes(editRow!.class_teacher)
                                  ? teacherOptions
                                  : [...teacherOptions, editRow!.class_teacher]
                                ).map((t) => (
                                  <option key={t} value={t}>
                                    {t || "Not assigned"}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              c.class_teacher || ""
                            )}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-700">
                            <span className="bg-slate-100 text-slate-800 text-xs font-semibold px-2.5 py-0.5 rounded">
                              {c.student_count || 0}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-700" data-field="display_order">
                            {editing ? (
                              <input
                                type="number"
                                value={editRow!.display_order}
                                onChange={(e) =>
                                  setEditRow({
                                    ...editRow!,
                                    display_order: e.target.value,
                                  })
                                }
                                className={editInputClass}
                              />
                            ) : (
                              c.display_order
                            )}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-700">
                            <div className="flex items-center gap-3">
                              {!editing && (
                                <>
                                  <button
                                    type="button"
                                    className="edit-btn text-blue-600 hover:text-blue-800 font-medium transition-colors"
                                    title="Edit"
                                    aria-label={`Edit class ${c.class_level} - ${c.section}`}
                                    onClick={() => startEdit(c)}
                                  >
                                    <i className="fa-solid fa-edit" />
                                  </button>
                                  <button
                                    type="button"
                                    className="delete-btn text-red-600 hover:text-red-700 font-medium transition-colors"
                                    title="Delete"
                                    aria-label={`Delete class ${c.class_level} - ${c.section}`}
                                    onClick={() => deleteRow(c)}
                                  >
                                    <i className="fa-solid fa-trash" />
                                  </button>
                                </>
                              )}
                              {editing && (
                                <>
                                  <button
                                    type="button"
                                    className="save-btn text-green-600 hover:text-green-800 font-medium transition-colors"
                                    title="Save"
                                    aria-label={`Save class ${c.class_level} - ${c.section}`}
                                    onClick={() => saveRow(c)}
                                  >
                                    <i className="fa-solid fa-check" />
                                  </button>
                                  <button
                                    type="button"
                                    className="cancel-btn text-slate-500 hover:text-slate-700 font-medium transition-colors"
                                    title="Cancel"
                                    aria-label={`Cancel editing class ${c.class_level} - ${c.section}`}
                                    onClick={() => {
                                      setEditingId(null);
                                      setEditRow(null);
                                    }}
                                  >
                                    <i className="fa-solid fa-times" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div
          className="fuzen-html-div"
          id="fuzen-tab-promotion"
          style={{ display: tab === "promotion" ? undefined : "none" }}
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 mb-6">
            <h2 className="text-xl font-semibold text-slate-800 mb-4">
              Year-end Promotion
            </h2>
            <p className="text-sm text-slate-600 mb-6">
              Select a source class and a target class to move students for the
              new academic year. If the source is Class 12, select &apos;Graduate&apos;
              to update their status instead.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div className="fuzen-html-div" id="fuzen-promo-source">
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="promo-source-select">
                  Source Class &amp; Section
                </label>
                <select
                  id="promo-source-select"
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setPreviewLoaded(false);
                    setSelectedIds(new Set());
                    if (
                      e.target.value.split("|")[0] !== "12" &&
                      target === "GRADUATE"
                    )
                      setTarget("");
                  }}
                  className={inputClass}
                >
                  <option value="">-- Select Source --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={`${c.class_level}|${c.section}`}>
                      Class {c.class_level} - Section {c.section}
                    </option>
                  ))}
                </select>
              </div>
              <div className="fuzen-html-div" id="fuzen-promo-target">
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="promo-target-select">
                  Target Class &amp; Section (or Graduate)
                </label>
                <select
                  id="promo-target-select"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  className={inputClass}
                >
                  <option value="">-- Select Target --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={`${c.class_level}|${c.section}`}>
                      Class {c.class_level} - Section {c.section}
                    </option>
                  ))}
                  <option
                    value="GRADUATE"
                    id="promo-graduate-opt"
                    className="font-bold text-red-600"
                    disabled={source.split("|")[0] !== "12"}
                  >
                    {source.split("|")[0] === "12"
                      ? "Graduate (end of school)"
                      : "Graduate (Class 12 only)"}
                  </option>
                </select>
              </div>
            </div>
            <p
              id="promo-error"
              className={`text-sm text-red-600 mb-3 ${promoError ? "" : "hidden"}`}
            >
              {promoError}
            </p>
            <button
              type="button"
              id="promo-load-btn"
              onClick={loadPreview}
              className="bg-white border border-slate-300 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm"
            >
              Load Preview
            </button>
          </div>
          <div
            className={`fuzen-html-div ${previewLoaded ? "" : "hidden"}`}
            id="fuzen-promo-preview"
          >
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
              <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-slate-800">
                    Students to be Promoted (
                    <span id="promo-count">{selectedStudents.length}</span> of{" "}
                    {previewStudents.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Failed students are deselected automatically. Uncheck any student to remove them from this promotion.
                  </p>
                </div>
                <button
                  type="button"
                  id="promo-execute-btn"
                  onClick={executePromotion}
                  disabled={Boolean(promoError) || selectedStudents.length === 0}
                  className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm focus:ring-4 focus:ring-blue-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <i className="fa-solid fa-right-left mr-2" /> Process Promotion
                </button>
              </div>
              <div className="overflow-auto max-h-96">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr>
                      <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200 w-20">
                        Promote
                      </th>
                      <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                        Name
                      </th>
                      <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                        Roll No
                      </th>
                      <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                        Current Status
                      </th>
                    </tr>
                  </thead>
                  <tbody id="promo-preview-tbody" className="divide-y divide-slate-100">
                    {previewStudents.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-6 py-8 text-center text-sm text-slate-500">
                          No students found in this class and section.
                        </td>
                      </tr>
                    )}
                    {previewStudents.map((s) => {
                      const failed = isFailedStatus(s.status);
                      const selected = !failed && selectedIds.has(s.id);
                      return (
                        <tr
                          key={s.id}
                          className={`transition-colors ${selected ? "hover:bg-slate-50" : "bg-slate-50/60 text-slate-400"}`}
                        >
                          <td className="px-6 py-4">
                            <input
                              type="checkbox"
                              checked={selected}
                              disabled={failed}
                              onChange={() => toggleStudent(s.id)}
                              aria-label={`Include ${s.name} in promotion`}
                              className="h-4 w-4 accent-[var(--ui-primary)] disabled:cursor-not-allowed"
                            />
                          </td>
                          <td className={`px-6 py-4 text-sm ${selected ? "text-slate-700" : "text-slate-400"}`}>
                            {s.name}
                          </td>
                          <td className={`px-6 py-4 text-sm ${selected ? "text-slate-700" : "text-slate-400"}`}>
                            {s.roll_no || "-"}
                          </td>
                          <td className="px-6 py-4 text-sm">
                            <span
                              className={`text-xs font-medium px-2 py-1 rounded ${
                                failed
                                  ? "bg-red-100 text-red-800"
                                  : "bg-blue-100 text-blue-800"
                              }`}
                            >
                              {s.status || "Active"}
                            </span>
                            {failed && (
                              <span className="ml-2 text-xs text-red-700">
                                Excluded automatically
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
