"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { apiRequest, showLoading } from "@/lib/client";
import { DAYS, SECTIONS, type Settings, type TimetableSlot } from "@/lib/types";
import { useModalA11y } from "@/lib/useModalA11y";

type Props = {
  settings: Settings;
  slots: TimetableSlot[];
  classLevels: string[];
  teachers: string[];
  subjects: string[];
};

type SlotModalState = {
  slotId: string;
  day: string;
  period: number;
  className: string;
  section: string;
  start: string;
  end: string;
  subject: string;
  teacher: string;
};

const inputClass =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 outline-none transition-[border-color,box-shadow]";
const readonlyClass =
  "bg-slate-100 border border-slate-300 text-slate-700 text-sm rounded-lg block w-full p-2.5 cursor-not-allowed";

export default function TimetableClient({
  settings,
  slots: initialSlots,
  classLevels,
  teachers,
  subjects: initialSubjects,
}: Props) {
  const router = useRouter();
  const [slots, setSlots] = useState<TimetableSlot[]>(initialSlots);
  const [subjects, setSubjects] = useState<string[]>(initialSubjects);
  const [viewMode, setViewMode] = useState<"class" | "teacher">("class");
  const [teacher, setTeacher] = useState("");
  const [className, setClassName] = useState("");
  const [section, setSection] = useState("");
  const [slotModal, setSlotModal] = useState<SlotModalState | null>(null);
  const [slotError, setSlotError] = useState("");
  const [timeError, setTimeError] = useState("");
  const [isNewSubject, setIsNewSubject] = useState(false);
  const [newSubject, setNewSubject] = useState("");
  const [copyModal, setCopyModal] = useState(false);
  const slotModalRef = useModalA11y<HTMLDivElement>(Boolean(slotModal), () =>
    closeSlotModal()
  );
  const copyModalRef = useModalA11y<HTMLDivElement>(copyModal, () =>
    setCopyModal(false)
  );
  const [copyTargetClass, setCopyTargetClass] = useState("");
  const [copyTargetSection, setCopyTargetSection] = useState("");

  function periodTime(period: number, list: TimetableSlot[] = slots) {
    const counts: Record<string, number> = {};
    for (const s of list) {
      if (
        s.period_number === period &&
        s.start_time &&
        s.end_time &&
        s.end_time > s.start_time
      ) {
        const k = `${s.start_time}-${s.end_time}`;
        counts[k] = (counts[k] || 0) + 1;
      }
    }
    const best = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    if (!best) return null;
    const [start, end] = best.split("-");
    return { start, end };
  }

  const teacherView = viewMode === "teacher";
  const scope = teacherView
    ? slots.filter((s) => s.teacher === teacher)
    : slots.filter(
        (s) => s.class_name === className && s.section === section
      );

  const printTitle = useMemo(() => {
    if (teacherView) return `Timetable - ${teacher || "Teacher"}`;
    if (className && section) return `Timetable - Class ${className} ${section}`;
    return "Timetable (Select Class & Section)";
  }, [teacherView, teacher, className, section]);

  function openSlotModal(day: string, period: number, slot: TimetableSlot | null) {
    setSlotError("");
    setTimeError("");
    setIsNewSubject(false);
    setNewSubject("");
    if (slot) {
      setSlotModal({
        slotId: slot.id,
        day,
        period,
        className,
        section,
        start: slot.start_time,
        end: slot.end_time,
        subject: slot.subject,
        teacher: slot.teacher,
      });
    } else {
      const pt =
        periodTime(period, slots.filter((s) => s.class_name === className && s.section === section)) ||
        periodTime(period, slots);
      setSlotModal({
        slotId: "",
        day,
        period,
        className,
        section,
        start: pt?.start || "",
        end: pt?.end || "",
        subject: "",
        teacher: "",
      });
    }
  }

  const doubleBook = useMemo(() => {
    if (!slotModal || !slotModal.teacher) return "";
    const conflict = slots.find(
      (s) =>
        s.day === slotModal.day &&
        s.period_number === slotModal.period &&
        s.teacher === slotModal.teacher &&
        (s.class_name !== slotModal.className || s.section !== slotModal.section)
    );
    return conflict
      ? `${slotModal.teacher} is already teaching Class ${conflict.class_name} - ${conflict.section} in this period.`
      : "";
  }, [slotModal, slots]);

  function closeSlotModal() {
    setSlotModal(null);
  }

  function openCopyModal() {
    if (!className || !section) {
      alert("Select a source class and section from the filters first.");
      return;
    }
    setCopyTargetClass("");
    setCopyTargetSection("");
    setCopyModal(true);
  }

  async function deleteSlot() {
    if (!slotModal?.slotId) return;
    if (
      !confirm(
        `Delete ${slotModal.day} period ${slotModal.period} (${slotModal.subject || "slot"})?`
      )
    )
      return;
    showLoading(true);
    const res = await apiRequest(`/api/timetable/${slotModal.slotId}`, {
      method: "DELETE",
    });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert("Failed to delete slot.");
      return;
    }
    setSlots((prev) => prev.filter((s) => s.id !== slotModal.slotId));
    closeSlotModal();
  }

  async function saveSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!slotModal) return;
    if (!slotModal.start || !slotModal.end || slotModal.end <= slotModal.start) {
      setTimeError("End time must be after start time.");
      return;
    }
    setTimeError("");
    const subjectValue = isNewSubject ? newSubject.trim() : slotModal.subject;
    if (!subjectValue) {
      setSlotError("Pick a subject.");
      return;
    }
    showLoading(true);
    const isUpdate = Boolean(slotModal.slotId);
    const payload = {
      class_name: slotModal.className,
      section: slotModal.section,
      day: slotModal.day,
      period_number: slotModal.period,
      start_time: slotModal.start,
      end_time: slotModal.end,
      subject: subjectValue,
      new_subject: isNewSubject ? subjectValue : "",
      teacher: slotModal.teacher,
    };
    const res = await apiRequest(
      isUpdate ? `/api/timetable/${slotModal.slotId}` : "/api/timetable",
      {
        method: isUpdate ? "PUT" : "POST",
        body: JSON.stringify(payload),
      }
    );
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert("Error saving slot: " + (res.data.message || "Unknown error"));
      return;
    }
    const saved: TimetableSlot = {
      id: isUpdate
        ? slotModal.slotId
        : String(res.data.id || Date.now().toString()),
      class_name: slotModal.className,
      section: slotModal.section,
      day: slotModal.day,
      period_number: slotModal.period,
      start_time: slotModal.start,
      end_time: slotModal.end,
      subject: subjectValue,
      teacher: slotModal.teacher,
    };
    setSlots((prev) => [
      ...prev.filter((s) => s.id !== saved.id),
      saved,
    ]);
    if (isNewSubject && !subjects.includes(subjectValue)) {
      setSubjects((prev) => [...prev, subjectValue].sort());
    }
    closeSlotModal();
  }

  async function submitCopy(e: React.FormEvent) {
    e.preventDefault();
    if (copyTargetClass === className && copyTargetSection === section) {
      alert("Target cannot be the same as the source.");
      return;
    }
    const sourceSlots = slots.filter(
      (s) => s.class_name === className && s.section === section
    );
    if (sourceSlots.length === 0) {
      alert("No slots to copy from the source class/section.");
      return;
    }
    if (
      !confirm(
        `Copy ${sourceSlots.length} slots to ${copyTargetClass}-${copyTargetSection}? Existing slots there will remain.`
      )
    )
      return;
    showLoading(true);
    const res = await apiRequest("/api/timetable/copy", {
      method: "POST",
      body: JSON.stringify({
        source_class: className,
        source_section: section,
        target_class: copyTargetClass,
        target_section: copyTargetSection,
      }),
    });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert(res.data.message || "Some slots could not be copied.");
      return;
    }
    setCopyModal(false);
    window.location.reload();
  }

  function renderGridRows() {
    if (teacherView && !teacher) {
      return (
        <tr>
          <td colSpan={7} className="p-8 text-center text-slate-500 italic">
            Select a teacher to see their week.
          </td>
        </tr>
      );
    }
    if (!teacherView && (!className || !section)) {
      return (
        <tr>
          <td colSpan={7} className="p-8 text-center text-slate-500 italic">
            Please select a Class and Section to view or edit the timetable.
          </td>
        </tr>
      );
    }
    const rows = [];
    for (let p = 1; p <= 8; p++) {
      const pt = periodTime(p, scope) || periodTime(p, slots);
      rows.push(
        <tr key={p} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
          <td className="px-4 py-4 border-r border-slate-200 text-center font-medium text-slate-700 bg-slate-50/50">
            <div>{p}</div>
            {pt && (
              <div className="text-[10px] text-slate-500 font-normal">
                {pt.start}-{pt.end}
              </div>
            )}
          </td>
          {DAYS.map((day) => {
            let slot: TimetableSlot | undefined;
            if (!teacherView) {
              slot = slots.find(
                (s) =>
                  s.class_name === className &&
                  s.section === section &&
                  s.day === day &&
                  s.period_number === p
              );
            } else {
              slot = slots.find(
                (s) =>
                  s.teacher === teacher &&
                  s.day === day &&
                  s.period_number === p
              );
            }
            const bad =
              slot &&
              slot.start_time &&
              slot.end_time &&
              slot.end_time <= slot.start_time;
            const baseClass =
              "px-4 py-3 border-r border-slate-200 align-top relative min-h-[5rem]";
            if (!teacherView) {
              return (
                <td
                  key={day}
                  className={`border-r border-slate-200 align-top ${
                    slot ? (bad ? "bg-amber-50" : "bg-blue-50/30") : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openSlotModal(day, p, slot || null)}
                    aria-label={
                      slot
                        ? `Edit ${day} period ${p}: ${slot.subject} with ${slot.teacher}`
                        : `Assign ${day} period ${p}`
                    }
                    className="flex h-full min-h-[4.5rem] w-full flex-col items-start px-4 py-3 text-left transition-colors hover:bg-slate-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                  >
                    {slot ? (
                      <>
                        <span className="font-semibold text-slate-800 text-sm">
                          {slot.subject}
                        </span>
                        <span className="text-xs text-slate-600 mt-1">
                          <i
                            className="fa-solid fa-user text-slate-400 mr-1"
                            aria-hidden="true"
                          />
                          {slot.teacher}
                        </span>
                        <span
                          className={`text-[10px] ${
                            bad
                              ? "text-amber-700 font-semibold"
                              : "text-slate-500"
                          } mt-1`}
                        >
                          {slot.start_time || ""} - {slot.end_time || ""}
                          {bad ? " (check time)" : ""}
                        </span>
                      </>
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-blue-600/80 text-xs font-medium">
                        <i
                          className="fa-solid fa-plus mr-1"
                          aria-hidden="true"
                        />{" "}
                        Assign
                      </span>
                    )}
                  </button>
                </td>
              );
            }
            return (
              <td key={day} className={baseClass}>
                {slot ? (
                  <>
                    <div className="font-semibold text-slate-800 text-sm">
                      {slot.subject}
                    </div>
                    <div className="text-xs text-slate-600 mt-1">
                      <i className="fa-solid fa-chalkboard text-slate-400 mr-1" />
                      {slot.class_name} - {slot.section}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {slot.start_time || ""} - {slot.end_time || ""}
                    </div>
                  </>
                ) : (
                  <div className="text-slate-300 text-xs italic text-center mt-2">
                    Free
                  </div>
                )}
              </td>
            );
          })}
        </tr>
      );
    }
    return rows;
  }

  return (
    <div
      className="ui-page main"
      id="page-parent"
    >
      <div
        className="w-full"
        id="fuzen-timetable-container"
      >
        <div
          className="fuzen-html-div flex flex-col md:flex-row justify-between items-start md:items-center mb-6 print:hidden"
          id="fuzen-timetable-header"
        >
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Timetable</h1>
            <p className="text-sm text-slate-600 mt-1">
              Manage weekly schedules for all classes and sections.
            </p>
          </div>
          <div className="flex gap-3 mt-4 md:mt-0">
            <button
              onClick={() => window.print()}
              className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm"
            >
              <i className="fa-solid fa-print mr-2" />Print
            </button>
            <button
              onClick={openCopyModal}
              className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm"
            >
              <i className="fa-solid fa-copy mr-2" />Copy to Section
            </button>
          </div>
        </div>

        <div
          className="fuzen-html-div bg-white border border-slate-200 rounded-xl shadow-sm p-4 mb-6 print:hidden"
          id="fuzen-timetable-filters"
        >
          <div className="flex flex-col md:flex-row gap-4 items-end">
            <div className="md:w-48">
              <label className="block text-xs font-semibold tracking-wider text-slate-500 uppercase mb-2" htmlFor="filter-mode">
                View
              </label>
              <select
                id="filter-mode"
                value={viewMode}
                onChange={(e) => setViewMode(e.target.value as "class" | "teacher")}
                className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5"
              >
                <option value="class">Class timetable</option>
                <option value="teacher">Teacher&apos;s week</option>
              </select>
            </div>
            <div className={`flex-1 ${teacherView ? "" : "hidden"}`}>
              <label className="block text-xs font-semibold tracking-wider text-slate-500 uppercase mb-2" htmlFor="filter-teacher">
                Teacher
              </label>
              <select
                id="filter-teacher"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5"
              >
                <option value="">Select Teacher...</option>
                {teachers.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className={`flex-1 ${teacherView ? "hidden" : ""}`}>
              <label className="block text-xs font-semibold tracking-wider text-slate-500 uppercase mb-2" htmlFor="filter-class">
                Class
              </label>
              <select
                id="filter-class"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5"
              >
                <option value="">Select Class...</option>
                {classLevels.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className={`flex-1 ${teacherView ? "hidden" : ""}`}>
              <label className="block text-xs font-semibold tracking-wider text-slate-500 uppercase mb-2" htmlFor="filter-section">
                Section
              </label>
              <select
                id="filter-section"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5"
              >
                <option value="">Select Section...</option>
                {SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div
          className="fuzen-html-div bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
          id="fuzen-timetable-print-area"
        >
          <div className="hidden print:block p-6 border-b border-slate-200">
            <h2 className="text-2xl font-semibold text-slate-800" id="print-title">
              {printTitle}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 border-b border-r border-slate-200 text-slate-500 uppercase text-xs font-semibold tracking-wider w-24 text-center">
                    Period
                  </th>
                  {DAYS.map((d) => (
                    <th
                      key={d}
                      className="px-4 py-3 border-b border-r border-slate-200 text-slate-500 uppercase text-xs font-semibold tracking-wider text-center min-w-[140px]"
                    >
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody id="grid-body">{renderGridRows()}</tbody>
            </table>
          </div>
        </div>
      </div>

      {slotModal && (
        <div className="relative z-[900]" id="fuzen-timetable-modals">
          <div
            id="slot-modal"
            className="fixed inset-0 flex items-center justify-center print:hidden"
          >
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
              onClick={closeSlotModal}
            />
            <div
              ref={slotModalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="slot-modal-title"
              tabIndex={-1}
              className="ui-dialog-panel relative bg-white rounded-xl shadow-lg w-full max-w-md mx-4 p-6 overflow-y-auto max-h-[90vh]"
            >
              <h3 className="text-xl font-medium text-slate-800 mb-4" id="slot-modal-title">
                {slotModal.slotId ? "Edit Slot" : "Assign Slot"}
              </h3>
              {doubleBook && (
                <div
                  id="double-book-warning"
                  className="mb-4 p-3 bg-red-50 border-l-4 border-red-500 text-red-700 text-sm rounded-r-lg"
                >
                  <strong>Warning:</strong> {doubleBook}
                </div>
              )}
              {timeError && (
                <div
                  id="slot-time-error"
                  className="mb-4 p-3 bg-amber-50 border-l-4 border-amber-500 text-amber-800 text-sm rounded-r-lg"
                >
                  {timeError}
                </div>
              )}
              {slotError && (
                <div className="mb-4 p-3 bg-red-50 border-l-4 border-red-500 text-red-700 text-sm rounded-r-lg">
                  {slotError}
                </div>
              )}
              <form id="slot-form" onSubmit={saveSlot} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1" htmlFor="timetableclient-field-124">
                      Day
                    </label>
                    <input id="timetableclient-field-124" type="text" readOnly value={slotModal.day} className={readonlyClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1" htmlFor="timetableclient-field-123">
                      Period
                    </label>
                    <input id="timetableclient-field-123" type="text" readOnly value={slotModal.period} className={readonlyClass} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1" htmlFor="timetableclient-field-122">
                      Class
                    </label>
                    <input id="timetableclient-field-122" type="text" readOnly value={slotModal.className} className={readonlyClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1" htmlFor="timetableclient-field-121">
                      Section
                    </label>
                    <input id="timetableclient-field-121" type="text" readOnly value={slotModal.section} className={readonlyClass} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1" htmlFor="timetableclient-field-120">
                      Start Time
                    </label>
                    <input id="timetableclient-field-120"
                      type="time"
                      required
                      value={slotModal.start}
                      onChange={(e) =>
                        setSlotModal({ ...slotModal, start: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1" htmlFor="timetableclient-field-119">
                      End Time
                    </label>
                    <input id="timetableclient-field-119"
                      type="time"
                      required
                      value={slotModal.end}
                      onChange={(e) =>
                        setSlotModal({ ...slotModal, end: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      className="block text-xs font-semibold text-slate-500 uppercase"
                      htmlFor="slot-subject"
                    >
                      Subject
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsNewSubject((v) => !v)}
                      className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                    >
                      {isNewSubject ? "Cancel" : "+ Add New"}
                    </button>
                  </div>
                  {isNewSubject ? (
                    <input
                      id="slot-subject"
                      type="text"
                      required
                      placeholder="Enter new subject name"
                      value={newSubject}
                      onChange={(e) => setNewSubject(e.target.value)}
                      className={inputClass}
                    />
                  ) : (
                    <select
                      id="slot-subject"
                      required
                      value={slotModal.subject}
                      onChange={(e) =>
                        setSlotModal({ ...slotModal, subject: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="">Select Subject...</option>
                      {subjects.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1" htmlFor="timetableclient-field-118">
                    Teacher
                  </label>
                  <select id="timetableclient-field-118"
                    required
                    value={slotModal.teacher}
                    onChange={(e) =>
                      setSlotModal({ ...slotModal, teacher: e.target.value })
                    }
                    className={inputClass}
                  >
                    <option value="">Select Teacher...</option>
                    {teachers.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-3 mt-6">
                  {slotModal.slotId && (
                    <button
                      type="button"
                      onClick={deleteSlot}
                      className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm mr-auto"
                    >
                      Delete
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeSlotModal}
                    className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm focus:ring-4 focus:ring-blue-300"
                  >
                    Save
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {copyModal && (
        <div className="relative z-[900]" id="fuzen-timetable-modals">
          <div
            id="copy-modal"
            className="fixed inset-0 flex items-center justify-center print:hidden"
          >
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
              onClick={() => setCopyModal(false)}
            />
            <div
              ref={copyModalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="copy-modal-title"
              tabIndex={-1}
              className="ui-dialog-panel relative bg-white rounded-xl shadow-lg w-full max-w-md mx-4 p-6"
            >
              <h3
                className="text-xl font-medium text-slate-800 mb-4"
                id="copy-modal-title"
              >
                Copy Timetable
              </h3>
              <p className="text-sm text-slate-600 mb-4">
                Copy all slots from the currently selected Class &amp; Section to
                a new target.
              </p>
              <form id="copy-form" onSubmit={submitCopy} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1" htmlFor="timetableclient-field-117">
                      Target Class
                    </label>
                    <select id="timetableclient-field-117"
                      required
                      value={copyTargetClass}
                      onChange={(e) => setCopyTargetClass(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Class...</option>
                      {classLevels.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1" htmlFor="timetableclient-field-116">
                      Target Section
                    </label>
                    <select id="timetableclient-field-116"
                      required
                      value={copyTargetSection}
                      onChange={(e) => setCopyTargetSection(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Section...</option>
                      {SECTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => setCopyModal(false)}
                    className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm focus:ring-4 focus:ring-blue-300"
                  >
                    Confirm Copy
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
