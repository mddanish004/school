"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { apiRequest, showLoading, toast } from "@/lib/client";
import { currentMonthISO, dmy, initials, todayISO } from "@/lib/format";
import {
  STAFF_ROLES,
  type Staff,
  type StaffAttendanceRecord,
} from "@/lib/types";
import DateInput from "@/components/DateInput";

type Props = {
  staff: Staff[];
  attendance: StaffAttendanceRecord[];
};

type AttendanceView = "daily" | "monthly" | "absentee";

const STATUSES = ["Present", "Absent", "Half Day", "Leave"] as const;
const ABSENT_STATUSES = ["Absent", "Leave", "Half Day"];

function recordDate(record: StaffAttendanceRecord): string {
  return String(record.date || "").slice(0, 10);
}

function normalizeStatus(status?: string): string {
  const s = String(status || "").trim();
  if (!s) return "Present";
  if (s.toLowerCase() === "half-day" || s.toLowerCase() === "half day") {
    return "Half Day";
  }
  return STATUSES.includes(s as (typeof STATUSES)[number]) ? s : "Present";
}

function statusTone(status: string): string {
  if (status === "Absent") return "is-danger";
  if (status === "Half Day") return "is-warning";
  if (status === "Leave") return "is-accent";
  return "is-success";
}

function roleLabel(value: string): string {
  return value === "Shopkeeper/Seller" ? "Shopkeeper / Seller" : value;
}

export default function StaffAttendanceTab({ staff, attendance }: Props) {
  const [view, setView] = useState<AttendanceView>("daily");
  const [records, setRecords] = useState<StaffAttendanceRecord[]>(attendance);

  const [attDate, setAttDate] = useState(todayISO());
  const [draft, setDraft] = useState<
    Record<string, { status?: string; remarks?: string }>
  >({});
  const [dailyRole, setDailyRole] = useState("");
  const [dailySearch, setDailySearch] = useState("");
  const [saving, setSaving] = useState(false);

  const [monthlyMonth, setMonthlyMonth] = useState(currentMonthISO());
  const [monthlyRole, setMonthlyRole] = useState("");
  const [monthlySearch, setMonthlySearch] = useState("");

  const [absenteeMonth, setAbsenteeMonth] = useState("");
  const [absenteeStatus, setAbsenteeStatus] = useState("");
  const [absenteeRole, setAbsenteeRole] = useState("");
  const [absenteeSearch, setAbsenteeSearch] = useState("");

  const staffById = useMemo(
    () => new Map(staff.map((s) => [s.id, s])),
    [staff]
  );

  const recordsByDate = useMemo(() => {
    const map = new Map<string, StaffAttendanceRecord>();
    for (const r of records) {
      if (recordDate(r) === attDate) map.set(r.staff_id, r);
    }
    return map;
  }, [records, attDate]);

  const currentStatus = (s: Staff) =>
    normalizeStatus(
      draft[s.id]?.status || recordsByDate.get(s.id)?.status || "Present"
    );

  const currentRemarks = (s: Staff) => {
    if (draft[s.id]?.remarks !== undefined) return draft[s.id]?.remarks || "";
    return recordsByDate.get(s.id)?.remarks || "";
  };

  const stats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let halfDay = 0;
    let leave = 0;
    for (const s of staff) {
      const st = normalizeStatus(
        draft[s.id]?.status || recordsByDate.get(s.id)?.status || "Present"
      );
      if (st === "Present") present++;
      else if (st === "Absent") absent++;
      else if (st === "Half Day") halfDay++;
      else if (st === "Leave") leave++;
    }
    const total = staff.length;
    return {
      total,
      present,
      absent,
      halfDay,
      leave,
      pct: total > 0 ? Math.round((present / total) * 100) : 0,
    };
  }, [staff, draft, recordsByDate]);

  const dailyStaff = useMemo(() => {
    const q = dailySearch.toLowerCase().trim();
    return staff.filter((s) => {
      if (dailyRole && s.role !== dailyRole) return false;
      if (q) {
        const hay = [s.name, s.employee_id, s.phone, s.role, s.designation]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [staff, dailyRole, dailySearch]);

  const monthlyRows = useMemo(() => {
    const q = monthlySearch.toLowerCase().trim();
    const grouped = new Map<
      string,
      { total: number; present: number; absent: number; halfDay: number; leave: number }
    >();
    for (const s of staff) {
      grouped.set(s.id, { total: 0, present: 0, absent: 0, halfDay: 0, leave: 0 });
    }
    for (const r of records) {
      if (recordDate(r).slice(0, 7) !== monthlyMonth) continue;
      const row = grouped.get(r.staff_id);
      if (!row) continue;
      row.total++;
      const st = normalizeStatus(r.status);
      if (st === "Present") row.present++;
      else if (st === "Absent") row.absent++;
      else if (st === "Half Day") row.halfDay++;
      else if (st === "Leave") row.leave++;
    }
    const filtered = staff.filter((s) => {
      if (monthlyRole && s.role !== monthlyRole) return false;
      if (q) {
        const hay = [s.name, s.employee_id, s.phone, s.role, s.designation]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const rows = filtered.map((s) => {
      const row = grouped.get(s.id) || {
        total: 0,
        present: 0,
        absent: 0,
        halfDay: 0,
        leave: 0,
      };
      const effective = row.present + row.halfDay * 0.5;
      const pct =
        row.total > 0 ? Math.round((effective / row.total) * 100) : 0;
      return { staff: s, ...row, pct };
    });
    const rowIds = new Set(rows.map((r) => r.staff.id));
    const workingDays = new Set(
      records
        .filter(
          (r) =>
            recordDate(r).slice(0, 7) === monthlyMonth &&
            rowIds.has(r.staff_id)
        )
        .map(recordDate)
    ).size;
    const withData = rows.filter((r) => r.total > 0);
    const avgPct = withData.length
      ? Math.round(
          withData.reduce((sum, r) => sum + r.pct, 0) / withData.length
        )
      : 0;
    const absences = rows.reduce(
      (sum, r) => sum + r.absent + r.leave + r.halfDay,
      0
    );
    return { rows, workingDays, avgPct, absences };
  }, [staff, records, monthlyMonth, monthlyRole, monthlySearch]);

  const absenteeRows = useMemo(() => {
    const q = absenteeSearch.toLowerCase().trim();
    return records
      .filter((r) => {
        const st = normalizeStatus(r.status);
        if (!ABSENT_STATUSES.includes(st)) return false;
        if (absenteeMonth && recordDate(r).slice(0, 7) !== absenteeMonth) {
          return false;
        }
        if (absenteeStatus && st !== absenteeStatus) return false;
        const s = staffById.get(r.staff_id);
        if (absenteeRole && (s?.role || "") !== absenteeRole) return false;
        if (q) {
          const hay = [
            r.staff_name,
            s?.name,
            r.remarks,
            s?.employee_id,
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        String(b.date || "").localeCompare(String(a.date || ""))
      );
  }, [
    records,
    staffById,
    absenteeMonth,
    absenteeStatus,
    absenteeRole,
    absenteeSearch,
  ]);

  function changeDate(value: string) {
    setAttDate(value || todayISO());
    setDraft({});
  }

  function updateStatus(staffId: string, status: string) {
    setDraft((prev) => ({
      ...prev,
      [staffId]: { ...(prev[staffId] || {}), status },
    }));
  }

  function updateRemarks(staffId: string, remarks: string) {
    setDraft((prev) => ({
      ...prev,
      [staffId]: { ...(prev[staffId] || {}), remarks },
    }));
  }

  function markAll(status: string) {
    setDraft((prev) => {
      const next = { ...prev };
      for (const s of staff) {
        next[s.id] = { ...(next[s.id] || {}), status };
      }
      return next;
    });
    toast(`All staff marked as ${status}`);
  }

  async function saveAttendance() {
    if (saving) return;
    setSaving(true);
    showLoading(true);
    try {
      const res = await apiRequest<{ records?: StaffAttendanceRecord[] }>(
        "/api/staff/attendance",
        {
          method: "POST",
          body: JSON.stringify({
            date: attDate,
            records: staff.map((s) => ({
              staff_id: s.id,
              staff_name: s.name,
              status: currentStatus(s),
              remarks: currentRemarks(s),
            })),
          }),
        }
      );
      if (!res.ok || res.data.status === "error") {
        toast(
          res.data.message || "Failed to save staff attendance",
          "danger"
        );
        return;
      }
      const saved = res.data.records || [];
      setRecords((prev) => {
        const map = new Map(
          prev
            .filter((r) => recordDate(r) === attDate)
            .map((r) => [r.staff_id, r])
        );
        for (const r of saved) map.set(r.staff_id, r);
        return [
          ...prev.filter((r) => recordDate(r) !== attDate),
          ...map.values(),
        ];
      });
      setDraft({});
      toast(`Staff attendance saved for ${attDate}`, "success");
    } catch {
      toast("Could not reach the server to save staff attendance", "danger");
    } finally {
      showLoading(false);
      setSaving(false);
    }
  }

  const monthlyTone = (pct: number) =>
    pct >= 90 ? "is-success" : pct >= 75 ? "is-warning" : "is-danger";

  return (
    <>
      <div className="ui-grid ui-grid-5 mb-4" id="fuzen-staff-att-stats">
        <div className="ui-stat">
          <span className="ui-stat-icon">
            <i className="fa-solid fa-users" />
          </span>
          <span className="ui-stat-value" id="fuzen-staff-stat-total">
            {stats.total}
          </span>
          <span className="ui-stat-label">Total Staff</span>
        </div>
        <div className="ui-stat is-success">
          <span className="ui-stat-icon is-success">
            <i className="fa-solid fa-user-check" />
          </span>
          <span className="ui-stat-value" id="fuzen-staff-stat-present">
            {stats.present}
          </span>
          <span className="ui-stat-label">
            Present (<span id="fuzen-staff-stat-present-pct">{stats.pct}%</span>)
          </span>
        </div>
        <div className="ui-stat is-danger">
          <span className="ui-stat-icon is-danger">
            <i className="fa-solid fa-user-xmark" />
          </span>
          <span className="ui-stat-value" id="fuzen-staff-stat-absent">
            {stats.absent}
          </span>
          <span className="ui-stat-label">Absent</span>
        </div>
        <div className="ui-stat is-info">
          <span className="ui-stat-icon is-info">
            <i className="fa-solid fa-circle-half-stroke" />
          </span>
          <span className="ui-stat-value" id="fuzen-staff-stat-halfday">
            {stats.halfDay}
          </span>
          <span className="ui-stat-label">Half Day</span>
        </div>
        <div className="ui-stat is-warning">
          <span className="ui-stat-icon is-warning">
            <i className="fa-solid fa-umbrella-beach" />
          </span>
          <span className="ui-stat-value" id="fuzen-staff-stat-leave">
            {stats.leave}
          </span>
          <span className="ui-stat-label">On Leave</span>
        </div>
      </div>

      <div className="ui-card">
        <div className="ui-card-head">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              className={`ui-btn ui-btn-sm ${
                view === "daily" ? "ui-btn-primary" : ""
              }`}
              id="fuzen-subtab-daily-btn"
              onClick={() => setView("daily")}
            >
              <i className="fa-solid fa-clipboard-check" /> Daily Attendance
              Entry
            </button>
            <button
              type="button"
              className={`ui-btn ui-btn-sm ${
                view === "monthly" ? "ui-btn-primary" : ""
              }`}
              id="fuzen-subtab-monthly-btn"
              onClick={() => setView("monthly")}
            >
              <i className="fa-solid fa-percent" /> Monthly Attendance
              Percentages
            </button>
            <button
              type="button"
              className={`ui-btn ui-btn-sm ${
                view === "absentee" ? "ui-btn-primary" : ""
              }`}
              id="fuzen-subtab-absentee-btn"
              onClick={() => setView("absentee")}
            >
              <i className="fa-solid fa-file-lines" /> Staff Absentee &amp;
              Leave Reports
            </button>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/a/attendance-entry" className="ui-btn ui-btn-sm">
              <i className="fa-solid fa-user-graduate" /> Student Attendance
              →
            </Link>
          </div>
        </div>

        {view === "daily" && (
          <div id="fuzen-view-staff-daily">
            <div className="ui-toolbar">
              <div className="flex items-center gap-2">
                <label
                  className="ui-label m-0 font-medium"
                  htmlFor="fuzen-staff-att-date"
                >
                  Date:
                </label>
                <DateInput
                  className="ui-input"
                  id="fuzen-staff-att-date"
                  style={{ maxWidth: 170 }}
                  value={attDate}
                  onChange={(e) => changeDate(e.target.value)}
                />
              </div>
              <select
                className="ui-select"
                id="fuzen-staff-att-role-filter"
                aria-label="Filter by role"
                value={dailyRole}
                onChange={(e) => setDailyRole(e.target.value)}
              >
                <option value="">All Categories / Roles</option>
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {roleLabel(r)}
                  </option>
                ))}
              </select>
              <label className="ui-search">
                <i className="fa-solid fa-search" aria-hidden="true" />
                <input
                  className="ui-input"
                  id="fuzen-staff-att-search"
                  aria-label="Search staff"
                  placeholder="Search staff name or ID..."
                  value={dailySearch}
                  onChange={(e) => setDailySearch(e.target.value)}
                />
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="ui-btn ui-btn-sm"
                  id="fuzen-btn-mark-all-present"
                  onClick={() => markAll("Present")}
                >
                  <i className="fa-solid fa-check-double ui-text-success" /> Mark
                  All Present
                </button>
                <button
                  type="button"
                  className="ui-btn ui-btn-sm"
                  id="fuzen-btn-mark-all-leave"
                  onClick={() => markAll("Leave")}
                >
                  <i className="fa-solid fa-umbrella-beach ui-text-warning" />{" "}
                  Mark All Leave
                </button>
              </div>
            </div>

            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Category / Role</th>
                    <th>Quick Marking (Status)</th>
                    <th>Remarks / Reason</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody id="fuzen-staff-att-tbody">
                  {dailyStaff.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="ui-muted text-center py-4">
                        No staff records found.
                      </td>
                    </tr>
                  ) : (
                    dailyStaff.map((s) => {
                      const currentSt = currentStatus(s);
                      const tone = statusTone(currentSt);
                      return (
                        <tr key={s.id}>
                          <td>
                            <div className="ui-row">
                              <span className="ui-avatar">
                                {initials(s.name)}
                              </span>
                              <div>
                                <div className="ui-cell-main">{s.name}</div>
                                <div className="ui-cell-sub">
                                  {s.employee_id
                                    ? `ID: ${s.employee_id}`
                                    : s.phone || "Staff"}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="ui-chip">
                              {s.role || s.designation || "Staff"}
                            </span>
                          </td>
                          <td>
                            <div className="ui-seg">
                              {STATUSES.map((status) => (
                                <button
                                  key={status}
                                  type="button"
                                  onClick={() => updateStatus(s.id, status)}
                                  className={
                                    currentSt === status
                                      ? `is-on ${statusTone(status)}`
                                      : ""
                                  }
                                >
                                  {status}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td>
                            <input
                              type="text"
                              className="ui-input ui-small"
                              placeholder="Add remarks / reason..."
                              value={currentRemarks(s)}
                              onChange={(e) =>
                                updateRemarks(s.id, e.target.value)
                              }
                            />
                          </td>
                          <td>
                            <span className={`ui-chip ${tone}`}>{currentSt}</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div
              className="ui-card-foot"
              style={{ justifyContent: "space-between", alignItems: "center" }}
            >
              <div className="ui-small ui-muted" id="fuzen-staff-att-summary-text">
                Ready to record attendance.
              </div>
              <button
                className="ui-btn ui-btn-primary"
                id="fuzen-save-staff-att-btn"
                onClick={saveAttendance}
                disabled={saving}
              >
                <i className="fa-solid fa-floppy-disk" /> Save Staff Attendance
              </button>
            </div>
          </div>
        )}

        {view === "monthly" && (
          <div id="fuzen-view-staff-monthly">
            <div className="ui-toolbar">
              <div className="flex items-center gap-2">
                <label
                  className="ui-label m-0 font-medium"
                  htmlFor="fuzen-staff-monthly-month"
                >
                  Month:
                </label>
                <input
                  type="month"
                  className="ui-input"
                  id="fuzen-staff-monthly-month"
                  style={{ maxWidth: 170 }}
                  value={monthlyMonth}
                  onChange={(e) => setMonthlyMonth(e.target.value)}
                />
              </div>
              <select
                className="ui-select"
                id="fuzen-staff-monthly-role-filter"
                aria-label="Filter monthly attendance by role"
                value={monthlyRole}
                onChange={(e) => setMonthlyRole(e.target.value)}
              >
                <option value="">All Categories / Roles</option>
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {roleLabel(r)}
                  </option>
                ))}
              </select>
              <label className="ui-search">
                <i className="fa-solid fa-search" aria-hidden="true" />
                <input
                  className="ui-input"
                  id="fuzen-staff-monthly-search"
                  aria-label="Search monthly attendance"
                  placeholder="Search staff name or ID..."
                  value={monthlySearch}
                  onChange={(e) => setMonthlySearch(e.target.value)}
                />
              </label>
            </div>

            <div className="p-4" id="fuzen-staff-monthly-metrics">
              <div className="ui-grid ui-grid-3">
                <div className="ui-stat">
                  <span className="ui-stat-icon">
                    <i className="fa-solid fa-calendar-days" />
                  </span>
                  <span className="ui-stat-value" id="fuzen-stat-monthly-days">
                    {monthlyRows.workingDays}
                  </span>
                  <span className="ui-stat-label">
                    Working Days Recorded
                  </span>
                </div>
                <div className="ui-stat is-success">
                  <span className="ui-stat-icon is-success">
                    <i className="fa-solid fa-chart-line" />
                  </span>
                  <span
                    className="ui-stat-value"
                    id="fuzen-stat-monthly-avg-pct"
                  >
                    {monthlyRows.avgPct}%
                  </span>
                  <span className="ui-stat-label">
                    Average Monthly Attendance
                  </span>
                </div>
                <div className="ui-stat is-danger">
                  <span className="ui-stat-icon is-danger">
                    <i className="fa-solid fa-user-clock" />
                  </span>
                  <span
                    className="ui-stat-value"
                    id="fuzen-stat-monthly-absences"
                  >
                    {monthlyRows.absences}
                  </span>
                  <span className="ui-stat-label">
                    Total Absences &amp; Leaves
                  </span>
                </div>
              </div>
            </div>

            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Category / Role</th>
                    <th className="ui-num">Days Tracked</th>
                    <th className="ui-num">Present</th>
                    <th className="ui-num">Half Days</th>
                    <th className="ui-num">Leaves</th>
                    <th className="ui-num">Absent</th>
                    <th className="ui-num">Attendance %</th>
                    <th>Standing</th>
                  </tr>
                </thead>
                <tbody id="fuzen-staff-monthly-tbody">
                  {monthlyRows.rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="ui-muted text-center py-4">
                        No attendance data for {monthlyMonth}.
                      </td>
                    </tr>
                  ) : (
                    monthlyRows.rows.map((row) => {
                      const standing =
                        row.total === 0
                          ? "—"
                          : row.pct >= 90
                          ? "Good"
                          : row.pct >= 75
                          ? "Fair"
                          : "Low";
                      const standingTone =
                        row.total === 0
                          ? "ui-muted"
                          : row.pct >= 90
                          ? "ui-text-success"
                          : row.pct >= 75
                          ? "ui-text-warning"
                          : "ui-text-danger";
                      return (
                        <tr key={row.staff.id}>
                          <td>
                            <div className="ui-cell-main">
                              {row.staff.name}
                            </div>
                          </td>
                          <td className="ui-muted ui-small">
                            {row.staff.role || row.staff.designation || "--"}
                          </td>
                          <td className="text-center ui-num">
                            {row.total}
                          </td>
                          <td className="text-center ui-num ui-text-success">
                            {row.present}
                          </td>
                          <td className="text-center ui-num ui-text-warning">
                            {row.halfDay}
                          </td>
                          <td className="text-center ui-num ui-text-accent">
                            {row.leave}
                          </td>
                          <td className="text-center ui-num ui-text-danger">
                            {row.absent}
                          </td>
                          <td className="text-center">
                            <span
                              className={`ui-chip ${monthlyTone(row.pct)}`}
                            >
                              {row.total > 0 ? `${row.pct}%` : "N/A"}
                            </span>
                          </td>
                          <td className={`font-semibold ${standingTone}`}>
                            {standing}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {view === "absentee" && (
          <div id="fuzen-view-staff-absentee">
            <div className="ui-toolbar">
              <div className="flex items-center gap-2">
                <label
                  className="ui-label m-0 font-medium"
                  htmlFor="fuzen-staff-absentee-month"
                >
                  Month Filter:
                </label>
                <input
                  type="month"
                  className="ui-input"
                  id="fuzen-staff-absentee-month"
                  style={{ maxWidth: 170 }}
                  value={absenteeMonth}
                  onChange={(e) => setAbsenteeMonth(e.target.value)}
                />
              </div>
              <select
                className="ui-select"
                id="fuzen-staff-absentee-status-filter"
                aria-label="Filter by status"
                value={absenteeStatus}
                onChange={(e) => setAbsenteeStatus(e.target.value)}
              >
                <option value="">All Absences &amp; Leaves</option>
                <option value="Absent">Absent Only</option>
                <option value="Leave">Leave Only</option>
                <option value="Half Day">Half Day Only</option>
              </select>
              <select
                className="ui-select"
                id="fuzen-staff-absentee-role-filter"
                aria-label="Filter absentee report by role"
                value={absenteeRole}
                onChange={(e) => setAbsenteeRole(e.target.value)}
              >
                <option value="">All Categories / Roles</option>
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {roleLabel(r)}
                  </option>
                ))}
              </select>
              <label className="ui-search">
                <i className="fa-solid fa-search" aria-hidden="true" />
                <input
                  className="ui-input"
                  id="fuzen-staff-absentee-search"
                  aria-label="Search staff absentee report"
                  placeholder="Search staff name or remark..."
                  value={absenteeSearch}
                  onChange={(e) => setAbsenteeSearch(e.target.value)}
                />
              </label>
            </div>

            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Staff Member</th>
                    <th>Category / Role</th>
                    <th>Status</th>
                    <th>Remarks / Reason</th>
                    <th>Marked By</th>
                  </tr>
                </thead>
                <tbody id="fuzen-staff-absentee-tbody">
                  {absenteeRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="ui-muted text-center py-4">
                        No staff absences or leaves recorded.
                      </td>
                    </tr>
                  ) : (
                    absenteeRows.map((r) => {
                      const s = staffById.get(r.staff_id);
                      const st = normalizeStatus(r.status);
                      return (
                        <tr key={r.id}>
                          <td className="ui-small">
                            {r.date ? dmy(recordDate(r)) : "--"}
                          </td>
                          <td className="ui-cell-main">
                            {r.staff_name || s?.name || "--"}
                          </td>
                          <td className="ui-muted ui-small">
                            {s?.role || s?.designation || "--"}
                          </td>
                          <td>
                            <span className={`ui-chip ${statusTone(st)}`}>
                              {st}
                            </span>
                          </td>
                          <td className="ui-muted ui-small">
                            {r.remarks || "--"}
                          </td>
                          <td className="ui-muted ui-small">
                            {r.marked_by || "--"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
