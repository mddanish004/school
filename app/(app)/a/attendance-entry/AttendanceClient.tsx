"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { apiRequest, showLoading } from "@/lib/client";
import { dmy, fillTemplate, todayISO, waLink } from "@/lib/format";
import { SECTIONS, type Settings } from "@/lib/types";
import DateInput from "@/components/DateInput";

type RosterItem = {
  id: string;
  name: string;
  roll_no: string;
  parent_phone: string;
  attendance_id: string | null;
  status: string;
  parent_notified: string;
};

type Props = {
  settings: Settings;
  roster: RosterItem[];
  classLevels: string[];
  date: string;
  className: string;
  section: string;
};

export default function AttendanceClient({
  settings,
  roster,
  classLevels,
  date,
  className,
  section,
}: Props) {
  const router = useRouter();
  const [students, setStudents] = useState<RosterItem[]>(roster);
  const [summary, setSummary] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    showLoading(false);
  }, [date, className, section]);

  const classChoices = useMemo(() => {
    const list: string[] = [];
    for (const lvl of ["Play Group", "Nursery", "LKG", "UKG", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]) {
      if (classLevels.includes(lvl)) list.push(lvl);
    }
    for (const lvl of classLevels) if (!list.includes(lvl)) list.push(lvl);
    return list;
  }, [classLevels]);

  function navigate(nextDate: string, nextClass: string, nextSection: string) {
    if (nextClass && nextSection) {
      showLoading(true);
      const params = new URLSearchParams({
        date: nextDate,
        class_name: nextClass,
        section: nextSection,
      });
      router.push(`/a/attendance-entry?${params.toString()}`);
    }
  }

  function onDateChange(value: string) {
    const today = todayISO();
    if (value > today) {
      alert("Future dates are not allowed for attendance");
      const params = new URLSearchParams({
        date: today,
        ...(className ? { class_name: className } : {}),
        ...(section ? { section } : {}),
      });
      router.replace(`/a/attendance-entry?${params.toString()}`);
      return;
    }
    navigate(value, className, section);
  }

  function onClassChange(value: string) {
    const params = new URLSearchParams({
      date,
      ...(value ? { class_name: value } : {}),
      ...(section ? { section } : {}),
    });
    router.replace(`/a/attendance-entry?${params.toString()}`);
  }

  function onSectionChange(value: string) {
    const params = new URLSearchParams({
      date,
      ...(className ? { class_name: className } : {}),
      ...(value ? { section: value } : {}),
    });
    router.replace(`/a/attendance-entry?${params.toString()}`);
  }

  function updateStatus(id: string, status: string) {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status } : s))
    );
  }

  async function submitAttendance() {
    if (submitting) return;
    setSubmitting(true);
    showLoading(true);
    const res = await apiRequest<{ ids?: Record<string, string> }>(
      "/api/attendance",
      {
        method: "POST",
        body: JSON.stringify({
          date,
          class_name: className,
          section,
          records: students.map((s) => ({ id: s.id, status: s.status })),
        }),
      }
    );
    showLoading(false);
    setSubmitting(false);
    if (!res.ok) {
      alert("Could not save attendance. Please try again.");
      return;
    }
    const ids = res.data.ids || {};
    setStudents((prev) =>
      prev.map((s) => {
        const isAbsent = s.status === "Absent";
        return {
          ...s,
          attendance_id: ids[s.id] || s.attendance_id,
          parent_notified: isAbsent ? s.parent_notified : "No",
        };
      })
    );
    setSummary(true);
  }

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    for (const s of students) {
      if (s.status === "Present") present++;
      if (s.status === "Absent") absent++;
      if (s.status === "Late") late++;
    }
    return { present, absent, late };
  }, [students]);

  function absenceMessage(s: RosterItem) {
    return fillTemplate(
      "absence",
      {
        student_name: s.name,
        class: `${className}-${section}`,
        date: dmy(date),
        roll_no: s.roll_no,
      },
      settings
    );
  }

  function markAbsenceSent(s: RosterItem) {
    setStudents((prev) =>
      prev.map((x) =>
        x.id === s.id ? { ...x, parent_notified: "Yes" } : x
      )
    );
    if (s.attendance_id) {
      apiRequest("/api/notify", {
        method: "POST",
        body: JSON.stringify({ docname: "Attendance", id: s.attendance_id }),
      }).catch(() => {});
    }
  }

  const absentList = students.filter((s) => s.status === "Absent");
  const pendingAbsent = absentList.filter(
    (s) => s.parent_notified !== "Yes" && s.parent_phone
  );

  function sendNextAbsence() {
    const next = pendingAbsent[0];
    if (!next) return;
    window.open(waLink(next.parent_phone, absenceMessage(next), settings.whatsapp_country_code), "_blank");
    markAbsenceSent(next);
  }

  return (
    <div className="ui-page">
      <div className="mx-auto w-full max-w-3xl">
        <div
          className="fuzen-html-div bg-white border border-slate-200 rounded-xl shadow-sm p-5 mb-6"
          id="fuzen-attendance-filters"
          style={{ display: summary ? "none" : undefined }}
        >
          <h1 className="text-xl font-bold text-slate-900 mb-4" id="fuzen-hero-heading">
            Mark Attendance
          </h1>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1" htmlFor="filter-date">
                Date
              </label>
              <DateInput
                id="filter-date"
                value={date}
                max={todayISO()}
                onChange={(e) => onDateChange(e.target.value)}
                className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-3 outline-none transition-[border-color,box-shadow] font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1" htmlFor="filter-class">
                Class
              </label>
              <select
                id="filter-class"
                value={className}
                onChange={(e) => onClassChange(e.target.value)}
                className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-3 font-medium"
              >
                <option value="">Select...</option>
                {classChoices.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1" htmlFor="filter-section">
                Section
              </label>
              <select
                id="filter-section"
                value={section}
                onChange={(e) => onSectionChange(e.target.value)}
                className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-3 font-medium"
              >
                <option value="">Select...</option>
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
          className="fuzen-html-div"
          id="fuzen-attendance-list-container"
          style={{ display: summary ? "none" : undefined }}
        >
          {!className || !section ? (
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-10 text-center">
              <div className="mb-3 text-slate-400 text-5xl">
                <i className="fa-solid fa-clipboard-list" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800 mb-1">
                Select a Class &amp; Section
              </h3>
              <p className="text-sm text-slate-500">
                Choose your class details above to start marking attendance.
              </p>
            </div>
          ) : (
            <>
              <div className="flex justify-between items-center mb-4 px-1">
                <span className="text-sm font-semibold text-slate-600">
                  {students.length} Students
                </span>
                <button
                  id="mark-all-present-btn"
                  onClick={() =>
                    setStudents((prev) =>
                      prev.map((s) => ({ ...s, status: "Present" }))
                    )
                  }
                  className="text-sm text-blue-600 hover:text-blue-800 font-medium px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors"
                >
                  <i className="fa-solid fa-check-double mr-1" /> Mark All Present
                </button>
              </div>
              <div id="student-list-ui" className="space-y-3">
                {students.map((s) => {
                  const isPresent = s.status === "Present";
                  const isAbsent = s.status === "Absent";
                  const isLate = s.status === "Late";
                  const pClass = isPresent
                    ? "bg-emerald-500 text-white shadow-sm ring-1 ring-emerald-500"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200";
                  const aClass = isAbsent
                    ? "bg-rose-500 text-white shadow-sm ring-1 ring-rose-500"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200";
                  const lClass = isLate
                    ? "bg-amber-500 text-white shadow-sm ring-1 ring-amber-500"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200";
                  return (
                    <div
                      key={s.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="font-bold text-slate-900 text-lg">{s.name}</div>
                        <div className="text-sm text-slate-500 mt-0.5">
                          Roll No: <span className="font-medium">{s.roll_no}</span>
                        </div>
                      </div>
                      <div className="flex gap-2 w-full md:w-auto">
                        <button
                          type="button"
                          onClick={() => updateStatus(s.id, "Present")}
                          className={`flex-1 md:w-28 py-2.5 rounded-lg text-sm font-semibold transition-colors ${pClass}`}
                        >
                          Present
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(s.id, "Absent")}
                          className={`flex-1 md:w-28 py-2.5 rounded-lg text-sm font-semibold transition-colors ${aClass}`}
                        >
                          Absent
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(s.id, "Late")}
                          className={`flex-1 md:w-28 py-2.5 rounded-lg text-sm font-semibold transition-colors ${lClass}`}
                        >
                          Late
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-6 bg-white border border-slate-200 rounded-xl p-4 shadow-sm sticky bottom-4">
                <button
                  id="submit-attendance-btn"
                  onClick={submitAttendance}
                  disabled={submitting}
                  className="w-full bg-blue-700 hover:bg-blue-800 text-white px-5 py-3.5 rounded-lg text-base font-semibold transition-colors shadow-sm focus:ring-4 focus:ring-blue-300"
                >
                  Submit Attendance
                </button>
              </div>
            </>
          )}
        </div>

        <div
          className="fuzen-html-div"
          id="fuzen-attendance-summary"
          style={{ display: summary ? "block" : "none" }}
        >
          <div className="max-w-xl mx-auto bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="fa-solid fa-check-circle text-3xl" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Attendance Saved!</h2>
            <p className="text-slate-600 mb-8 text-lg bg-slate-50 rounded-lg py-3 px-4 inline-block">
              <span className="font-semibold text-emerald-600">{counts.present}</span>{" "}
              Present •{" "}
              <span className="font-semibold text-amber-500">{counts.late}</span> Late •{" "}
              <span className="font-semibold text-rose-600">{counts.absent}</span>{" "}
              Absent
            </p>
            <div
              id="absence-actions"
              className={`mb-6 ${counts.absent > 0 ? "" : "hidden"}`}
            >
              <button
                id="send-absence-msg-btn"
                onClick={sendNextAbsence}
                disabled={pendingAbsent.length === 0}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-lg font-medium transition-colors shadow-sm w-full"
              >
                <i className="fa-brands fa-whatsapp mr-2" />{" "}
                <span id="send-absence-label">
                  {pendingAbsent.length
                    ? `Send next message (${pendingAbsent.length} left)`
                    : "All parents notified"}
                </span>
              </button>
              <p className="text-xs text-slate-500 mt-2">
                Each tap opens one parent&apos;s WhatsApp chat with the message
                ready. Tap again for the next parent.
              </p>
              <div
                id="absence-msg-list"
                className="mt-4 text-left divide-y divide-slate-100 border border-slate-200 rounded-lg"
              >
                {absentList.map((s) => {
                  const done = s.parent_notified === "Yes";
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5"
                    >
                      <div>
                        <div className="text-sm font-medium text-slate-800">
                          {s.name}
                        </div>
                        <div
                          className={`text-xs ${
                            done ? "text-emerald-600" : "text-slate-500"
                          }`}
                        >
                          {done ? (
                            <>
                              <i className="fa-solid fa-check mr-1" />
                              Parent notified
                            </>
                          ) : (
                            "Not sent yet"
                          )}
                        </div>
                      </div>
                      {s.parent_phone ? (
                        <a
                          href={waLink(
                            s.parent_phone,
                            absenceMessage(s),
                            settings.whatsapp_country_code
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => markAbsenceSent(s)}
                          className={`inline-flex items-center gap-1 text-xs font-medium px-3 py-2 rounded-lg ${
                            done
                              ? "bg-slate-100 text-slate-600"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          <i className="fa-brands fa-whatsapp" />{" "}
                          {done ? "Send again" : "Send"}
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">No phone</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              <button
                id="back-to-list-btn"
                onClick={() => setSummary(false)}
                className="text-slate-500 hover:text-slate-700 font-medium text-sm transition-colors"
              >
                <i className="fa-solid fa-arrow-left mr-1" /> Back to Roster
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
