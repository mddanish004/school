"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, showLoading, toast } from "@/lib/client";
import { computeStaffDues } from "@/lib/finance";
import { amt, currentMonthISO, dmy, initials, inr, todayISO } from "@/lib/format";
import {
  STAFF_ROLES,
  type Settings,
  type Staff,
  type StaffAttendanceRecord,
  type StaffPayment,
} from "@/lib/types";
import { useModalA11y } from "@/lib/useModalA11y";
import StaffAttendanceTab from "./StaffAttendanceTab";

type Props = {
  settings: Settings;
  staff: Staff[];
  payments: StaffPayment[];
  staffAttendance: StaffAttendanceRecord[];
};

const MODAL_STYLE: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "center",
  padding: "6vh 16px 16px",
  background: "rgba(17, 14, 12, 0.45)",
  overflowY: "auto",
};

export default function TeamManagementClient({
  settings,
  staff,
  payments,
  staffAttendance,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<
    "directory" | "ledger" | "receipts" | "attendance"
  >("directory");

  useEffect(() => {
    function syncHashTab() {
      const hash = window.location.hash;
      if (hash === "#attendance") setTab("attendance");
      else if (hash === "#ledger") setTab("ledger");
      else if (hash === "#receipts") setTab("receipts");
      else setTab("directory");
    }
    syncHashTab();
    window.addEventListener("hashchange", syncHashTab);
    return () => window.removeEventListener("hashchange", syncHashTab);
  }, []);

  const [staffSearch, setStaffSearch] = useState("");
  const [staffRole, setStaffRole] = useState("");
  const [staffStatus, setStaffStatus] = useState("");

  const [ledgerMonth, setLedgerMonth] = useState(currentMonthISO());
  const [ledgerRole, setLedgerRole] = useState("");
  const [ledgerSearch, setLedgerSearch] = useState("");

  const [receiptSearch, setReceiptSearch] = useState("");
  const [receiptMonth, setReceiptMonth] = useState("");

  const [staffModal, setStaffModal] = useState<{
    open: boolean;
    editing: Staff | null;
  }>({ open: false, editing: null });
  const [paymentModal, setPaymentModal] = useState<{
    open: boolean;
    staffId: string;
  }>({ open: false, staffId: "" });
  const [openingModal, setOpeningModal] = useState<Staff | null>(null);
  const [editPayment, setEditPayment] = useState<StaffPayment | null>(null);
  const [slip, setSlip] = useState<StaffPayment | null>(null);

  function selectTab(next: "directory" | "ledger" | "receipts" | "attendance") {
    setTab(next);
    window.history.replaceState(null, "", `#${next}`);
    window.dispatchEvent(new Event("hashchange"));
  }

  const filteredStaff = useMemo(() => {
    const q = staffSearch.toLowerCase().trim();
    return staff.filter((s) => {
      if (staffRole && s.role !== staffRole) return false;
      if (staffStatus && s.status !== staffStatus) return false;
      if (q) {
        const hay = [
          s.name,
          s.employee_id,
          s.phone,
          s.email,
          s.department,
          s.designation,
          s.role,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [staff, staffSearch, staffRole, staffStatus]);

  const ledgerRows = useMemo(() => {
    const q = ledgerSearch.toLowerCase().trim();
    let totalSalary = 0;
    let totalOpening = 0;
    let totalPaid = 0;
    let totalDues = 0;
    const rows = staff
      .filter((s) => {
        if (ledgerRole && s.role !== ledgerRole) return false;
        if (q) {
          const hay = [s.name, s.employee_id, s.role, s.department]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((s) => {
        const breakdown = computeStaffDues(s, payments, ledgerMonth);
        totalSalary += breakdown.fixedSalary;
        totalOpening += breakdown.openingBalance;
        totalPaid += breakdown.paidThisMonth;
        totalDues += Math.max(0, breakdown.remainingDue);
        return { staff: s, breakdown };
      });
    return {
      rows,
      totalSalary,
      totalOpening,
      totalPaid,
      totalDues,
    };
  }, [staff, payments, ledgerMonth, ledgerRole, ledgerSearch]);

  const filteredReceipts = useMemo(() => {
    const q = receiptSearch.toLowerCase().trim();
    return payments.filter((p) => {
      if (receiptMonth && p.month_year !== receiptMonth) return false;
      if (q) {
        const hay = [p.receipt_no, p.staff_name, p.role, p.payment_mode, p.status]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, receiptSearch, receiptMonth]);

  async function deleteStaff(s: Staff) {
    if (!confirm(`Delete ${s.name}?`)) return;
    showLoading(true);
    const res = await apiRequest(`/api/staff/${s.id}`, { method: "DELETE" });
    showLoading(false);
    if (!res.ok) {
      toast("Failed to delete staff", "danger");
      return;
    }
    toast("Staff deleted", "success");
    router.refresh();
  }

  async function cancelPayment(p: StaffPayment) {
    if (!confirm("Cancel this payment record?")) return;
    showLoading(true);
    const res = await apiRequest(`/api/staff/payments/${p.id}`, {
      method: "PUT",
      body: JSON.stringify({ status: "Cancelled" }),
    });
    showLoading(false);
    if (!res.ok) {
      toast("Failed to cancel payment", "danger");
      return;
    }
    toast("Payment cancelled", "success");
    router.refresh();
  }

  async function deletePayment(p: StaffPayment) {
    if (!confirm("Delete this payment record?")) return;
    showLoading(true);
    const res = await apiRequest(`/api/staff/payments/${p.id}`, {
      method: "DELETE",
    });
    showLoading(false);
    if (!res.ok) {
      toast("Failed to delete payment", "danger");
      return;
    }
    toast("Payment deleted", "success");
    router.refresh();
  }

  function moneySign(value: number) {
    if (value < 0) return `${inr(Math.abs(value))} (Adv)`;
    return inr(value);
  }

  return (
    <div className="fuzen-html-div" id="fuzen-page-parent">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #fuzen-printable-slip, #fuzen-printable-slip * { visibility: visible !important; }
          #fuzen-printable-slip { position: absolute; left: 0; top: 0; width: 100%; margin: 0; padding: 24px; }
          .no-print { display: none !important; }
        }
      `}</style>
      <div className="ui-page">
        <div className="ui-page-head">
          <div>
            <h1 className="ui-page-title">Staff Management</h1>
            <p className="ui-page-sub">
              Staff directory, opening balances &amp; advances, monthly salary dues,
              and payment slips
            </p>
          </div>
          <div className="ui-actions">
            <button
              className="ui-btn ui-btn-primary"
              onClick={() => setStaffModal({ open: true, editing: null })}
            >
              <i className="fa-solid fa-user-plus" /> Add Staff
            </button>
          </div>
        </div>

        <div className="ui-tabs" data-ui-tabs="">
          <button
            className={`ui-tab ${tab === "directory" ? "is-active" : ""}`}
            onClick={() => selectTab("directory")}
          >
            <i className="fa-solid fa-users" /> Staff Directory
          </button>
          <button
            className={`ui-tab ${tab === "ledger" ? "is-active" : ""}`}
            onClick={() => selectTab("ledger")}
          >
            <i className="fa-solid fa-book" /> Salary &amp; Dues Ledger
          </button>
          <button
            className={`ui-tab ${tab === "receipts" ? "is-active" : ""}`}
            onClick={() => selectTab("receipts")}
          >
            <i className="fa-solid fa-receipt" /> Salary Receipts
          </button>
          <button
            className={`ui-tab ${tab === "attendance" ? "is-active" : ""}`}
            onClick={() => selectTab("attendance")}
          >
            <i className="fa-solid fa-calendar-check" /> Staff Attendance
          </button>
        </div>

        {/* TAB 1: STAFF DIRECTORY */}
        <div data-tab-panel="directory" className={tab === "directory" ? "" : "ui-hidden"}>
          <div className="ui-card">
            <div className="ui-toolbar">
              <label className="ui-search">
                <i className="fa-solid fa-search" aria-hidden="true" />
                <input
                  className="ui-input"
                  aria-label="Search staff"
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  placeholder="Search staff by name, ID, phone, email..."
                />
              </label>
              <select
                aria-label="Filter by role"
                className="ui-select"
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value)}
              >
                <option value="">All Categories / Roles</option>
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r === "Shopkeeper/Seller" ? "Shopkeeper / Seller" : r}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by status"
                className="ui-select"
                value={staffStatus}
                onChange={(e) => setStaffStatus(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Category / Role</th>
                    <th>Designation &amp; Dept</th>
                    <th>Contact</th>
                    <th className="ui-num">Monthly Salary</th>
                    <th className="ui-num">Opening Balance</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStaff.map((s) => {
                    const ob = Number(s.opening_balance) || 0;
                    const obDisplay =
                      ob > 0 ? (
                        <span className="font-semibold ui-text-warning">
                          {inr(ob)} (Due)
                        </span>
                      ) : ob < 0 ? (
                        <span className="font-semibold ui-text-info">
                          {inr(Math.abs(ob))} (Advance)
                        </span>
                      ) : (
                        <span className="ui-muted">₹0</span>
                      );
                    return (
                      <tr key={s.id} data-id={s.id}>
                        <td>
                          <div className="ui-row">
                            <span className="ui-avatar">{initials(s.name)}</span>
                            <div>
                              <div className="ui-cell-main">{s.name}</div>
                              <div className="ui-cell-sub">
                                {s.employee_id || "No ID"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="ui-chip">{s.role}</span>
                        </td>
                        <td>
                          <div className="ui-cell-main">{s.designation || "-"}</div>
                          <div className="ui-cell-sub">{s.department || ""}</div>
                        </td>
                        <td>
                          <div className="ui-cell-main">{s.phone || "-"}</div>
                          <div className="ui-cell-sub">{s.email || ""}</div>
                        </td>
                        <td className="ui-num font-semibold">{inr(s.monthly_salary)}</td>
                        <td className="ui-num">{obDisplay}</td>
                        <td>
                          <span
                            className={`ui-chip ${
                              s.status === "Active" ? "is-success" : "is-danger"
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td>
                          <div className="ui-row-actions">
                            {ob > 0 && (
                              <button
                                className="ui-btn ui-btn-ghost ui-icon-btn"
                                onClick={() => setOpeningModal(s)}
                                title="Pay Opening Dues"
                              >
                                <i className="fa-solid fa-coins ui-text-warning" />
                              </button>
                            )}
                            <button
                              className="ui-btn ui-btn-ghost ui-icon-btn"
                              onClick={() =>
                                setPaymentModal({ open: true, staffId: s.id })
                              }
                              title="Record Salary Payment"
                            >
                              <i className="fa-solid fa-money-bill-wave ui-text-success" />
                            </button>
                            <button
                              className="ui-btn ui-btn-ghost ui-icon-btn"
                              onClick={() =>
                                setStaffModal({ open: true, editing: s })
                              }
                              title="Edit Staff"
                            >
                              <i className="fa-solid fa-edit" />
                            </button>
                            <button
                              className="ui-btn ui-btn-ghost ui-icon-btn"
                              onClick={() => deleteStaff(s)}
                              title="Delete"
                            >
                              <i className="fa-solid fa-trash ui-text-danger" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filteredStaff.length === 0 && (
              <div className="ui-empty">
                <div className="ui-empty-icon">
                  <i className="fa-solid fa-user-friends" />
                </div>
                <div className="ui-empty-title">No staff members found</div>
                <div className="ui-empty-text">
                  Add your school teachers, drivers, sweepers, and administration
                  team.
                </div>
                <button
                  className="ui-btn ui-btn-primary"
                  onClick={() => setStaffModal({ open: true, editing: null })}
                >
                  <i className="fa-solid fa-plus" /> Add Staff Member
                </button>
              </div>
            )}
          </div>
        </div>

        {/* TAB 2: SALARY & DUES LEDGER */}
        <div data-tab-panel="ledger" className={tab === "ledger" ? "" : "ui-hidden"}>
          <div className="ui-grid ui-grid-4 mb-4">
            <div className="ui-stat">
              <span className="ui-stat-icon">
                <i className="fa-solid fa-money-bill-wave" />
              </span>
              <span className="ui-stat-value">{inr(ledgerRows.totalSalary)}</span>
              <span className="ui-stat-label">Monthly Fixed Salary</span>
            </div>
            <div className="ui-stat is-info">
              <span className="ui-stat-icon is-info">
                <i className="fa-solid fa-scale-balanced" />
              </span>
              <span className="ui-stat-value">
                {ledgerRows.totalOpening < 0
                  ? `-${inr(Math.abs(ledgerRows.totalOpening))}`
                  : inr(ledgerRows.totalOpening)}
              </span>
              <span className="ui-stat-label">
                Total Opening Balance / Advances
              </span>
            </div>
            <div className="ui-stat is-success">
              <span className="ui-stat-icon is-success">
                <i className="fa-solid fa-circle-check" />
              </span>
              <span className="ui-stat-value">{inr(ledgerRows.totalPaid)}</span>
              <span className="ui-stat-label">Paid This Month</span>
            </div>
            <div className="ui-stat is-danger">
              <span className="ui-stat-icon is-danger">
                <i className="fa-solid fa-clock" />
              </span>
              <span className="ui-stat-value">{inr(ledgerRows.totalDues)}</span>
              <span className="ui-stat-label">Net Remaining Balance Due</span>
            </div>
          </div>

          <div className="ui-card">
            <div className="ui-toolbar">
              <div className="flex items-center gap-2">
                <label className="ui-label m-0 font-medium" htmlFor="teammanagementclient-field-63">Month:</label>
                <input id="teammanagementclient-field-63"
                  type="month"
                  className="ui-input"
                  style={{ maxWidth: 170 }}
                  value={ledgerMonth}
                  onChange={(e) => setLedgerMonth(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter ledger by role"
                className="ui-select"
                value={ledgerRole}
                onChange={(e) => setLedgerRole(e.target.value)}
              >
                <option value="">All Categories</option>
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r === "Shopkeeper/Seller" ? "Shopkeeper / Seller" : r}
                  </option>
                ))}
              </select>
              <label className="ui-search">
                <i className="fa-solid fa-search" aria-hidden="true" />
                <input
                  className="ui-input"
                  aria-label="Search salary ledger"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  placeholder="Search staff name or ID..."
                />
              </label>
            </div>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Role</th>
                    <th className="ui-num">Monthly Salary</th>
                    <th className="ui-num">Opening Balance</th>
                    <th className="ui-num">Paid (This Month)</th>
                    <th className="ui-num">Remaining Due</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerRows.rows.map(({ staff: s, breakdown: b }) => {
                    const ob = b.openingBalance;
                    const rem = b.remainingDue;
                    const obDisplay =
                      ob > 0 ? (
                        <span className="ui-text-warning font-semibold">
                          {inr(ob)}
                        </span>
                      ) : ob < 0 ? (
                        <span className="ui-text-info font-semibold">
                          {inr(Math.abs(ob))} (Adv)
                        </span>
                      ) : (
                        <span className="ui-muted">₹0</span>
                      );
                    let statusChip;
                    if (rem <= 0 && b.paidThisMonth > 0)
                      statusChip = <span className="ui-chip is-success">Settled</span>;
                    else if (rem < 0)
                      statusChip = <span className="ui-chip is-info">Advance</span>;
                    else if (b.paidThisMonth > 0)
                      statusChip = (
                        <span className="ui-chip is-warning">Partial Due</span>
                      );
                    else
                      statusChip = <span className="ui-chip is-danger">Unpaid</span>;
                    const remDisplay =
                      rem < 0 ? (
                        <span className="ui-text-info font-bold">
                          {inr(Math.abs(rem))} (Adv Credit)
                        </span>
                      ) : rem > 0 ? (
                        <span className="ui-text-danger font-bold">{inr(rem)}</span>
                      ) : (
                        <span className="ui-text-success font-bold">{inr(0)}</span>
                      );
                    return (
                      <tr key={s.id}>
                        <td>
                          <div className="ui-row">
                            <span className="ui-avatar">{initials(s.name)}</span>
                            <div>
                              <div className="ui-cell-main">{s.name}</div>
                              <div className="ui-cell-sub">
                                {s.employee_id || "ID not set"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="ui-chip">{s.role}</span>
                        </td>
                        <td className="ui-num font-semibold">
                          {inr(b.fixedSalary)}
                        </td>
                        <td className="ui-num">{obDisplay}</td>
                        <td
                          className={`ui-num ${
                            b.paidThisMonth > 0
                              ? "ui-text-success font-semibold"
                              : "ui-muted"
                          }`}
                        >
                          {inr(b.paidThisMonth)}
                        </td>
                        <td className="ui-num">{remDisplay}</td>
                        <td>{statusChip}</td>
                        <td>
                          <div className="flex items-center gap-1 justify-end">
                            {Number(s.opening_balance) > 0 && (
                              <button
                                className="ui-btn ui-btn-sm"
                                onClick={() => setOpeningModal(s)}
                                title="Pay Opening Dues"
                              >
                                <i className="fa-solid fa-coins ui-text-warning" /> Pay Dues
                              </button>
                            )}
                            <button
                              className="ui-btn ui-btn-primary ui-btn-sm"
                              onClick={() =>
                                setPaymentModal({ open: true, staffId: s.id })
                              }
                            >
                              <i className="fa-solid fa-hand-holding-dollar" /> Record Payment
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {ledgerRows.rows.length === 0 && (
              <div className="ui-empty">
                <div className="ui-empty-icon">
                  <i className="fa-solid fa-book" />
                </div>
                <div className="ui-empty-title">No staff records in ledger</div>
                <div className="ui-empty-text">
                  Add staff to view salary ledger and record payments.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* TAB 3: SALARY RECEIPTS */}
        <div data-tab-panel="receipts" className={tab === "receipts" ? "" : "ui-hidden"}>
          <div className="ui-card">
            <div className="ui-toolbar">
              <label className="ui-search">
                <i className="fa-solid fa-search" aria-hidden="true" />
                <input
                  className="ui-input"
                  aria-label="Search salary receipts"
                  value={receiptSearch}
                  onChange={(e) => setReceiptSearch(e.target.value)}
                  placeholder="Search receipt no, staff name..."
                />
              </label>
              <input
                type="month"
                aria-label="Filter receipts by month"
                className="ui-input"
                style={{ maxWidth: 170 }}
                value={receiptMonth}
                onChange={(e) => setReceiptMonth(e.target.value)}
              />
            </div>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Receipt #</th>
                    <th>Payment Date</th>
                    <th>Staff Member</th>
                    <th>Role</th>
                    <th>Salary Month</th>
                    <th className="ui-num">Amount Paid</th>
                    <th className="ui-num">Remaining Due</th>
                    <th>Mode</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReceipts.map((p) => {
                    const isCancelled = p.status === "Cancelled";
                    const rem = Number(p.remaining_due) || 0;
                    const remDisplay =
                      rem < 0 ? (
                        <span className="ui-text-info">
                          {inr(Math.abs(rem))} (Adv)
                        </span>
                      ) : rem > 0 ? (
                        <span className="ui-text-danger">{inr(rem)}</span>
                      ) : (
                        inr(rem)
                      );
                    return (
                      <tr
                        key={p.id}
                        className={isCancelled ? "opacity-60" : ""}
                        style={
                          isCancelled
                            ? { backgroundColor: "var(--ui-surface-2)" }
                            : undefined
                        }
                      >
                        <td
                          className={`font-mono font-bold ${
                            isCancelled ? "line-through ui-muted" : ""
                          }`}
                        >
                          {p.receipt_no || "-"}
                        </td>
                        <td>{p.payment_date ? dmy(p.payment_date) : "-"}</td>
                        <td>
                          <div
                            className={`ui-cell-main font-semibold ${
                              isCancelled ? "line-through ui-muted" : ""
                            }`}
                          >
                            {p.staff_name}
                          </div>
                        </td>
                        <td>
                          <span className="ui-chip">{p.role}</span>
                        </td>
                        <td>{p.month_year || "-"}</td>
                        <td
                          className={`ui-num font-bold ${
                            isCancelled
                              ? "line-through ui-muted"
                              : "ui-text-success"
                          }`}
                        >
                          {inr(p.amount_paid)}
                        </td>
                        <td className="ui-num font-semibold">
                          {isCancelled ? (
                            <span className="ui-muted">—</span>
                          ) : (
                            remDisplay
                          )}
                        </td>
                        <td>
                          <span className="ui-chip is-info">{p.payment_mode}</span>
                        </td>
                        <td>
                          <span
                            className={`ui-chip ${
                              isCancelled ? "is-danger" : "is-success"
                            }`}
                          >
                            {p.status || "Paid"}
                          </span>
                        </td>
                        <td>
                          <div className="ui-row-actions">
                            <button
                              className="ui-btn ui-btn-ghost ui-icon-btn"
                              onClick={() => setSlip(p)}
                              title="View / Print Slip"
                            >
                              <i className="fa-solid fa-print" />
                            </button>
                            <button
                              className="ui-btn ui-btn-ghost ui-icon-btn"
                              onClick={() => setEditPayment(p)}
                              title="Edit Payment"
                            >
                              <i className="fa-solid fa-edit" />
                            </button>
                            {!isCancelled && (
                              <button
                                className="ui-btn ui-btn-ghost ui-icon-btn"
                                onClick={() => cancelPayment(p)}
                                title="Cancel Payment"
                              >
                                <i className="fa-solid fa-ban ui-text-warning" />
                              </button>
                            )}
                            <button
                              className="ui-btn ui-btn-ghost ui-icon-btn"
                              onClick={() => deletePayment(p)}
                              title="Delete Payment"
                            >
                              <i className="fa-solid fa-trash ui-text-danger" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filteredReceipts.length === 0 && (
              <div className="ui-empty">
                <div className="ui-empty-icon">
                  <i className="fa-solid fa-receipt" />
                </div>
                <div className="ui-empty-title">No salary receipts found</div>
                <div className="ui-empty-text">
                  Record a staff salary payment to generate a receipt.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* TAB 4: STAFF ATTENDANCE */}
        <div
          data-tab-panel="attendance"
          className={tab === "attendance" ? "" : "ui-hidden"}
        >
          <StaffAttendanceTab
            key={staff.map((s) => s.id).join("|")}
            staff={staff}
            attendance={staffAttendance}
          />
        </div>
      </div>

      {staffModal.open && (
        <StaffModal
          staff={staffModal.editing}
          onClose={() => setStaffModal({ open: false, editing: null })}
          onSaved={(editing) => {
            setStaffModal({ open: false, editing: null });
            toast(editing ? "Staff updated" : "Staff member added", "success");
            router.refresh();
          }}
        />
      )}

      {paymentModal.open && (
        <PaymentModal
          staffList={staff}
          payments={payments}
          initialStaffId={paymentModal.staffId}
          onClose={() => setPaymentModal({ open: false, staffId: "" })}
          onSuccess={(payment) => {
            setPaymentModal({ open: false, staffId: "" });
            setSlip(payment);
            router.refresh();
          }}
        />
      )}

      {openingModal && (
        <OpeningPaymentModal
          staff={openingModal}
          onClose={() => setOpeningModal(null)}
          onSuccess={(payment) => {
            setOpeningModal(null);
            setSlip(payment);
            router.refresh();
          }}
        />
      )}

      {editPayment && (
        <EditPaymentModal
          payment={editPayment}
          onClose={() => setEditPayment(null)}
          onSaved={() => {
            setEditPayment(null);
            toast("Salary payment updated", "success");
            router.refresh();
          }}
        />
      )}

      {slip && (
        <SlipModal
          payment={slip}
          settings={settings}
          onClose={() => setSlip(null)}
        />
      )}
    </div>
  );
}

function StaffModal({
  staff,
  onClose,
  onSaved,
}: {
  staff: Staff | null;
  onClose: () => void;
  onSaved: (editing: boolean) => void;
}) {
  const modalRef = useModalA11y<HTMLDivElement>(true, onClose);
  const [form, setForm] = useState({
    name: staff?.name || "",
    employee_id: staff?.employee_id || "",
    role: staff?.role || "Teacher",
    monthly_salary: staff ? String(staff.monthly_salary) : "",
    opening_balance: staff ? String(staff.opening_balance || 0) : "0",
    phone: staff?.phone || "",
    email: staff?.email || "",
    department: staff?.department || "",
    designation: staff?.designation || "",
    subjects: staff?.subjects || "",
    qualification: staff?.qualification || "",
    joining_date: staff?.joining_date || "",
    status: staff?.status || "Active",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  function update(k: keyof typeof form, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    showLoading(true);
    const res = await apiRequest(staff ? `/api/staff/${staff.id}` : "/api/staff", {
      method: staff ? "PUT" : "POST",
      body: JSON.stringify({
        ...form,
        monthly_salary: Number(form.monthly_salary) || 0,
        opening_balance: Number(form.opening_balance) || 0,
      }),
    });
    showLoading(false);
    setSaving(false);
    if (!res.ok || res.data.status === "error") {
      setError("Could not save the staff record. Check your connection and try again.");
      return;
    }
    onSaved(Boolean(staff));
  }
  const field = (label: React.ReactNode, input: React.ReactNode) => (
    <label className="ui-field">
      <span className="ui-label">{label}</span>
      {input}
    </label>
  );
  return (
    <div className="ui-modal is-open" style={MODAL_STYLE}>
      <div className="ui-modal-panel" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="staff-modal-title" tabIndex={-1}>
        <div className="ui-modal-head">
          <h3 className="ui-modal-title" id="staff-modal-title">
            {staff ? `Edit Staff: ${staff.name}` : "Add Staff Member"}
          </h3>
          <button className="ui-btn ui-btn-ghost ui-icon-btn" type="button" onClick={onClose} aria-label="Close dialog">
            <i className="fa-solid fa-times" />
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="ui-modal-body">
            {error && <div role="alert" className="ui-banner is-danger mb-3">{error}</div>}
            <div className="ui-form">
              {field(
                <>
                  Full Name<span className="ui-req">*</span>
                </>,
                <input
                  className="ui-input"
                  required
                  value={form.name}
                  onChange={(e) => update("name", e.target.value)}
                  placeholder="e.g. Ramesh Kumar"
                />
              )}
              {field(
                "Employee ID",
                <input
                  className="ui-input"
                  value={form.employee_id}
                  onChange={(e) => update("employee_id", e.target.value)}
                  placeholder="e.g. EMP001"
                />
              )}
              {field(
                <>
                  Category / Role<span className="ui-req">*</span>
                </>,
                <select
                  className="ui-select"
                  required
                  value={form.role}
                  onChange={(e) => update("role", e.target.value)}
                >
                  {[
                    "Teacher",
                    "Admin",
                    "Accountant",
                    "Sweeper",
                    "Driver",
                    "Watchman",
                    "Shopkeeper/Seller",
                    "Other",
                  ].map((r) => (
                    <option key={r} value={r}>
                      {r === "Shopkeeper/Seller" ? "Shopkeeper / Seller" : r}
                    </option>
                  ))}
                </select>
              )}
              {field(
                <>
                  Fixed Monthly Salary (₹)<span className="ui-req">*</span>
                </>,
                <input
                  type="number"
                  step="any"
                  min="0"
                  className="ui-input"
                  required
                  value={form.monthly_salary}
                  onChange={(e) => update("monthly_salary", e.target.value)}
                  placeholder="e.g. 25000"
                />
              )}
              {field(
                "Opening Dues / Opening Balance (₹)",
                <>
                  <input
                    type="number"
                    step="any"
                    className="ui-input"
                    value={form.opening_balance}
                    onChange={(e) => update("opening_balance", e.target.value)}
                    placeholder="e.g. 5000 for due, -3000 for advance"
                  />
                  <p className="text-xs ui-muted mt-1">
                    Use negative values (e.g. -5000) for advances paid in advance.
                  </p>
                </>
              )}
              {field(
                "Phone",
                <input
                  type="tel"
                  className="ui-input"
                  value={form.phone}
                  onChange={(e) => update("phone", e.target.value)}
                  placeholder="e.g. 9876543210"
                />
              )}
              {field(
                "Email",
                <input
                  type="email"
                  className="ui-input"
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  placeholder="e.g. staff@school.com"
                />
              )}
              {field(
                "Department",
                <input
                  className="ui-input"
                  value={form.department}
                  onChange={(e) => update("department", e.target.value)}
                  placeholder="e.g. Mathematics, Transport, Maintenance"
                />
              )}
              {field(
                "Designation",
                <input
                  className="ui-input"
                  value={form.designation}
                  onChange={(e) => update("designation", e.target.value)}
                  placeholder="e.g. Senior Teacher, Head Driver"
                />
              )}
              {field(
                "Subjects (if Teacher)",
                <input
                  className="ui-input"
                  value={form.subjects}
                  onChange={(e) => update("subjects", e.target.value)}
                  placeholder="e.g. Physics, Chemistry"
                />
              )}
              {field(
                "Qualification",
                <input
                  className="ui-input"
                  value={form.qualification}
                  onChange={(e) => update("qualification", e.target.value)}
                  placeholder="e.g. B.Ed, M.Sc"
                />
              )}
              {field(
                "Joining Date",
                <input
                  type="date"
                  className="ui-input"
                  value={form.joining_date}
                  onChange={(e) => update("joining_date", e.target.value)}
                />
              )}
              {field(
                "Status",
                <select
                  className="ui-select"
                  value={form.status}
                  onChange={(e) => update("status", e.target.value)}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              )}
            </div>
          </div>
          <div className="ui-modal-foot">
            <button type="button" className="ui-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
              Save Staff
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PaymentModal({
  staffList,
  payments,
  initialStaffId,
  onClose,
  onSuccess,
}: {
  staffList: Staff[];
  payments: StaffPayment[];
  initialStaffId: string;
  onClose: () => void;
  onSuccess: (payment: StaffPayment) => void;
}) {
  const modalRef = useModalA11y<HTMLDivElement>(true, onClose);
  const [staffId, setStaffId] = useState(initialStaffId || "");
  const [month, setMonth] = useState(currentMonthISO());
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState("Cash");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const selected = staffList.find((s) => s.id === staffId);
  const breakdown = selected
    ? computeStaffDues(selected, payments, month)
    : {
        openingBalance: 0,
        fixedSalary: 0,
        previousDue: 0,
        totalDue: 0,
        paidThisMonth: 0,
        remainingDue: 0,
      };
  const payableNow = breakdown.remainingDue;

  useEffect(() => {
    if (selected && payableNow > 0) {
      setAmount(String(payableNow));
    } else if (!selected) {
      setAmount("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staffId, month]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const amtValue = Number(amount) || 0;
    if (!(amtValue > 0)) {
      setError("Enter a payment amount greater than zero.");
      return;
    }
    setError("");
    setSaving(true);
    showLoading(true);
    const res = await apiRequest<{ payment?: StaffPayment }>("/api/staff/payments", {
      method: "POST",
      body: JSON.stringify({
        staff_id: staffId,
        month_year: month,
        amount_paid: amtValue,
        payment_date: date,
        payment_mode: mode,
        remarks,
      }),
    });
    showLoading(false);
    setSaving(false);
    if (!res.ok || res.data.status === "error" || !res.data.payment) {
      setError(res.data.message || "Payment failed.");
      return;
    }
    toast("Salary payment recorded & receipt generated", "success");
    onSuccess(res.data.payment);
  }

  const openingDisplay =
    breakdown.openingBalance < 0
      ? `${inr(Math.abs(breakdown.openingBalance))} (Advance)`
      : inr(breakdown.openingBalance);
  const prevDisplay =
    breakdown.previousDue < 0
      ? `${inr(Math.abs(breakdown.previousDue))} (Advance Credit)`
      : inr(breakdown.previousDue);
  const totalDisplay =
    payableNow < 0 ? `${inr(Math.abs(payableNow))} (Advance Credit)` : inr(payableNow);

  return (
    <div className="ui-modal is-open" style={MODAL_STYLE}>
      <div className="ui-modal-panel" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="payment-modal-title" tabIndex={-1}>
        <div className="ui-modal-head">
          <h3 className="ui-modal-title" id="payment-modal-title">Record Staff Salary Payment</h3>
          <button className="ui-btn ui-btn-ghost ui-icon-btn" type="button" onClick={onClose} aria-label="Close dialog">
            <i className="fa-solid fa-times" />
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="ui-modal-body">
            {error && <div role="alert" className="ui-banner is-danger mb-3">{error}</div>}
            <div className="ui-form">
              <div className="ui-field ui-span-2">
                <label className="ui-label" htmlFor="teammanagementclient-field-61">
                  Staff Member<span className="ui-req">*</span>
                </label>
                <select id="teammanagementclient-field-61"
                  className="ui-select"
                  required
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                >
                  <option value="">Select Staff Member</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.role} - Salary: {inr(s.monthly_salary)} | Opening:{" "}
                      {inr(s.opening_balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-60">
                  Salary Month<span className="ui-req">*</span>
                </label>
                <input id="teammanagementclient-field-60"
                  type="month"
                  className="ui-input"
                  required
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-59">Fixed Monthly Salary</label>
                <input id="teammanagementclient-field-59"
                  type="text"
                  className="ui-input"
                  readOnly
                  value={selected ? inr(breakdown.fixedSalary) : ""}
                  style={{ backgroundColor: "var(--ui-surface-2)" }}
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-58">Opening Balance / Advance</label>
                <input id="teammanagementclient-field-58"
                  type="text"
                  className="ui-input"
                  readOnly
                  value={selected ? openingDisplay : ""}
                  style={{ backgroundColor: "var(--ui-surface-2)" }}
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-57">Previous Balance Carried Forward</label>
                <input id="teammanagementclient-field-57"
                  type="text"
                  className="ui-input"
                  readOnly
                  value={selected ? prevDisplay : ""}
                  style={{ backgroundColor: "var(--ui-surface-2)" }}
                />
              </div>
              <div className="ui-field ui-span-2">
                <div
                  className="p-3 rounded border text-sm"
                  style={{
                    borderColor: "var(--ui-line)",
                    backgroundColor: "var(--ui-surface-2)",
                  }}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-medium">
                      Total Outstanding Due Before Payment:
                    </span>
                    <span className="font-bold text-base">
                      {selected ? totalDisplay : "₹0"}
                    </span>
                  </div>
                  <div className="text-xs ui-muted mt-1">
                    (Monthly Salary + Previous Due / Advance - Already Paid This Month)
                  </div>
                </div>
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-56">
                  Amount Paying Now (₹)<span className="ui-req">*</span>
                </label>
                <input id="teammanagementclient-field-56"
                  type="number"
                  step="any"
                  min="1"
                  className="ui-input font-bold"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount to disburse"
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-55">
                  Payment Date<span className="ui-req">*</span>
                </label>
                <input id="teammanagementclient-field-55"
                  type="date"
                  className="ui-input"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-54">
                  Payment Mode<span className="ui-req">*</span>
                </label>
                <select id="teammanagementclient-field-54"
                  className="ui-select"
                  required
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
              <div className="ui-field ui-span-2">
                <label className="ui-label" htmlFor="teammanagementclient-field-53">Remarks / Notes</label>
                <input id="teammanagementclient-field-53"
                  className="ui-input"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Salary payment including previous carried balance"
                />
              </div>
            </div>
          </div>
          <div className="ui-modal-foot">
            <button type="button" className="ui-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
              Record Payment &amp; Generate Receipt
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function OpeningPaymentModal({
  staff,
  onClose,
  onSuccess,
}: {
  staff: Staff;
  onClose: () => void;
  onSuccess: (payment: StaffPayment) => void;
}) {
  const modalRef = useModalA11y<HTMLDivElement>(true, onClose);
  const [amount, setAmount] = useState(
    staff.opening_balance > 0 ? String(staff.opening_balance) : ""
  );
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState("Cash");
  const [remarks, setRemarks] = useState("Settlement of previous opening dues");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const val = Number(amount) || 0;
    if (!(val > 0) || val > staff.opening_balance) {
      setError("Enter an amount greater than zero.");
      return;
    }
    setError("");
    setSaving(true);
    showLoading(true);
    const res = await apiRequest<{ payment?: StaffPayment }>(
      "/api/staff/opening-payment",
      {
        method: "POST",
        body: JSON.stringify({
          staff_id: staff.id,
          amount_paid: val,
          payment_date: date,
          payment_mode: mode,
          remarks,
        }),
      }
    );
    showLoading(false);
    setSaving(false);
    if (!res.ok || res.data.status === "error" || !res.data.payment) {
      setError(res.data.message || "Payment failed.");
      return;
    }
    toast("Opening dues payment recorded", "success");
    onSuccess(res.data.payment);
  }

  return (
    <div className="ui-modal is-open" style={MODAL_STYLE}>
      <div className="ui-modal-panel" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="opening-modal-title" tabIndex={-1}>
        <div className="ui-modal-head">
          <h3 className="ui-modal-title" id="opening-modal-title">Pay Previous Opening Dues</h3>
          <button className="ui-btn ui-btn-ghost ui-icon-btn" type="button" onClick={onClose} aria-label="Close dialog">
            <i className="fa-solid fa-times" />
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="ui-modal-body">
            {error && <div role="alert" className="ui-banner is-danger mb-3">{error}</div>}
            <div className="ui-form">
              <div className="ui-field ui-span-2">
                <label className="ui-label" htmlFor="teammanagementclient-field-52">Staff Member</label>
                <input id="teammanagementclient-field-52"
                  type="text"
                  className="ui-input font-medium"
                  readOnly
                  value={`${staff.name} (${staff.role || "Staff"})`}
                  style={{ backgroundColor: "var(--ui-surface-2)" }}
                />
              </div>
              <div className="ui-field ui-span-2">
                <label className="ui-label" htmlFor="teammanagementclient-field-51">Current Opening Balance Due</label>
                <input id="teammanagementclient-field-51"
                  type="text"
                  className="ui-input font-bold ui-text-warning"
                  readOnly
                  value={inr(staff.opening_balance)}
                  style={{ backgroundColor: "var(--ui-surface-2)" }}
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-50">
                  Amount to Pay (₹)<span className="ui-req">*</span>
                </label>
                <input id="teammanagementclient-field-50"
                  type="number"
                  step="any"
                  min="1"
                  max={staff.opening_balance}
                  className="ui-input font-bold"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount to pay"
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-49">
                  Payment Date<span className="ui-req">*</span>
                </label>
                <input id="teammanagementclient-field-49"
                  type="date"
                  className="ui-input"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="ui-field ui-span-2">
                <label className="ui-label" htmlFor="teammanagementclient-field-48">
                  Payment Mode<span className="ui-req">*</span>
                </label>
                <select id="teammanagementclient-field-48"
                  className="ui-select"
                  required
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
              <div className="ui-field ui-span-2">
                <label className="ui-label" htmlFor="teammanagementclient-field-47">Remarks / Notes</label>
                <input id="teammanagementclient-field-47"
                  className="ui-input"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Previous opening dues settlement"
                />
              </div>
            </div>
          </div>
          <div className="ui-modal-foot">
            <button type="button" className="ui-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
              Record Opening Dues Payment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditPaymentModal({
  payment,
  onClose,
  onSaved,
}: {
  payment: StaffPayment;
  onClose: () => void;
  onSaved: () => void;
}) {
  const modalRef = useModalA11y<HTMLDivElement>(true, onClose);
  const [month, setMonth] = useState(
    payment.month_year === "Opening Dues" ? "" : payment.month_year
  );
  const [amount, setAmount] = useState(String(payment.amount_paid));
  const [date, setDate] = useState(payment.payment_date || todayISO());
  const [mode, setMode] = useState(payment.payment_mode || "Cash");
  const [status, setStatus] = useState(payment.status || "Paid");
  const [remarks, setRemarks] = useState(payment.remarks || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const val = Number(amount) || 0;
    if (!(val > 0)) {
      setError("Amount must be greater than zero.");
      return;
    }
    setSaving(true);
    showLoading(true);
    const res = await apiRequest(`/api/staff/payments/${payment.id}`, {
      method: "PUT",
      body: JSON.stringify({
        month_year: month || payment.month_year,
        amount_paid: val,
        payment_date: date,
        payment_mode: mode,
        status,
        remarks,
      }),
    });
    showLoading(false);
    setSaving(false);
    if (!res.ok || res.data.status === "error") {
      setError(res.data.message || "Update failed.");
      return;
    }
    onSaved();
  }

  return (
    <div className="ui-modal is-open" style={MODAL_STYLE}>
      <div className="ui-modal-panel" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="edit-payment-modal-title" tabIndex={-1}>
        <div className="ui-modal-head">
          <h3 className="ui-modal-title" id="edit-payment-modal-title">Edit Salary Payment</h3>
          <button className="ui-btn ui-btn-ghost ui-icon-btn" type="button" onClick={onClose} aria-label="Close dialog">
            <i className="fa-solid fa-times" />
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="ui-modal-body">
            {error && <div role="alert" className="ui-banner is-danger mb-3">{error}</div>}
            <div className="ui-form">
              <div className="ui-field ui-span-2">
                <label className="ui-label" htmlFor="teammanagementclient-field-46">Staff Member</label>
                <input id="teammanagementclient-field-46"
                  type="text"
                  className="ui-input font-medium"
                  readOnly
                  value={`${payment.staff_name} (${payment.role})`}
                  style={{ backgroundColor: "var(--ui-surface-2)" }}
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-45">Receipt #</label>
                <input id="teammanagementclient-field-45"
                  type="text"
                  className="ui-input font-mono font-bold"
                  readOnly
                  value={payment.receipt_no || "-"}
                  style={{ backgroundColor: "var(--ui-surface-2)" }}
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-44">Salary Month</label>
                <input id="teammanagementclient-field-44"
                  type="month"
                  className="ui-input"
                  required
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-43">
                  Amount Paid (₹)<span className="ui-req">*</span>
                </label>
                <input id="teammanagementclient-field-43"
                  type="number"
                  step="any"
                  min="1"
                  className="ui-input font-bold"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-42">
                  Payment Date<span className="ui-req">*</span>
                </label>
                <input id="teammanagementclient-field-42"
                  type="date"
                  className="ui-input"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-41">
                  Payment Mode<span className="ui-req">*</span>
                </label>
                <select id="teammanagementclient-field-41"
                  className="ui-select"
                  required
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="teammanagementclient-field-40">Status</label>
                <select id="teammanagementclient-field-40"
                  className="ui-select"
                  required
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="Paid">Paid</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div className="ui-field ui-span-2">
                <label className="ui-label" htmlFor="teammanagementclient-field-39">Remarks</label>
                <input id="teammanagementclient-field-39"
                  className="ui-input"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="ui-modal-foot">
            <button type="button" className="ui-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SlipModal({
  payment: p,
  settings,
  onClose,
}: {
  payment: StaffPayment;
  settings: Settings;
  onClose: () => void;
}) {
  const modalRef = useModalA11y<HTMLDivElement>(true, onClose);
  const isOpening = p.month_year === "Opening Dues";
  const isCancelled = p.status === "Cancelled";
  const prev = Number(p.previous_due) || 0;
  const tot = Number(p.total_due) || 0;
  const rem = Number(p.remaining_due) || 0;
  const fixedDisplay = isOpening ? "₹0" : inr(p.monthly_salary || 0);
  const prevDisplay =
    prev < 0 ? `${inr(Math.abs(prev))} (Advance Credit)` : inr(prev);
  const totDisplay =
    tot < 0 ? `${inr(Math.abs(tot))} (Advance Credit)` : inr(tot);
  const remLabel = rem < 0 ? "Remaining Advance Balance" : "Remaining Balance Due";
  const remDisplay =
    rem < 0 ? `${inr(Math.abs(rem))} (Advance)` : inr(rem);
  const remClass =
    rem < 0 ? "ui-text-info" : rem > 0 ? "ui-text-danger" : "ui-text-success";

  return (
    <div className="ui-modal is-open" style={MODAL_STYLE}>
      <div className="ui-modal-panel" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="slip-modal-title" tabIndex={-1} style={{ maxWidth: 680 }}>
        <div className="ui-modal-head no-print">
          <h3 className="ui-modal-title" id="slip-modal-title">Salary Payment Slip</h3>
          <div className="flex items-center gap-2">
            <button
              className="ui-btn ui-btn-primary ui-btn-sm"
              type="button"
              onClick={() => window.print()}
            >
              <i className="fa-solid fa-print" /> Print Slip
            </button>
            <button className="ui-btn ui-btn-ghost ui-icon-btn" type="button" onClick={onClose} aria-label="Close dialog">
              <i className="fa-solid fa-times" />
            </button>
          </div>
        </div>
        <div className="ui-modal-body p-6" id="fuzen-printable-slip">
          <div
            className="border rounded-lg p-6"
            style={{ borderColor: "var(--ui-line)", background: "var(--ui-surface)" }}
          >
            {isCancelled && (
              <div className="ui-banner is-danger mb-4">
                <i className="fa-solid fa-ban" />{" "}
                <strong>THIS RECEIPT HAS BEEN CANCELLED</strong>
              </div>
            )}
            <div
              className="text-center pb-4 border-b"
              style={{ borderColor: "var(--ui-line)" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={settings.logo || "/logo.svg"}
                alt="Logo"
                className="mx-auto mb-2 h-12 w-12 object-contain"
              />
              <h2 className="text-xl font-bold tracking-tight">
                {settings.school_name}
              </h2>
              <p className="ui-muted text-xs mt-1">
                {settings.address}
                {settings.phone ? ` · ${settings.phone}` : ""}
              </p>
              <div
                className="inline-block px-3 py-1 mt-2 text-xs font-semibold uppercase tracking-wider rounded"
                style={{ background: "var(--ui-surface-2)" }}
              >
                Staff Salary Payment Slip
              </div>
            </div>
            <div
              className="grid grid-cols-2 gap-4 py-4 border-b text-sm"
              style={{ borderColor: "var(--ui-line)" }}
            >
              <div>
                <p className="ui-muted text-xs">Receipt Number</p>
                <p className="font-bold font-mono">{p.receipt_no || "-"}</p>
                <p className="ui-muted text-xs mt-2">Payment Date</p>
                <p className="font-medium">{dmy(p.payment_date || todayISO())}</p>
              </div>
              <div>
                <p className="ui-muted text-xs">Staff Name</p>
                <p className="font-bold text-base">{p.staff_name || "-"}</p>
                <p className="ui-muted text-xs mt-1">Role / Department</p>
                <p className="font-medium">{p.role || "-"}</p>
              </div>
            </div>
            <div className="py-4 border-b" style={{ borderColor: "var(--ui-line)" }}>
              <table className="w-full text-sm">
                <tbody>
                  <tr className="border-b" style={{ borderColor: "var(--ui-line)" }}>
                    <td className="py-2 ui-muted">Salary Period</td>
                    <td className="py-2 text-right font-medium">
                      {isOpening ? "Opening Dues Settlement" : p.month_year || "-"}
                    </td>
                  </tr>
                  <tr className="border-b" style={{ borderColor: "var(--ui-line)" }}>
                    <td className="py-2 ui-muted">Fixed Monthly Salary</td>
                    <td className="py-2 text-right font-medium">{fixedDisplay}</td>
                  </tr>
                  <tr className="border-b" style={{ borderColor: "var(--ui-line)" }}>
                    <td className="py-2 ui-muted">Previous Balance Carried Forward</td>
                    <td className="py-2 text-right font-medium">{prevDisplay}</td>
                  </tr>
                  <tr className="border-b" style={{ borderColor: "var(--ui-line)" }}>
                    <td className="py-2 font-semibold">Total Payable Amount</td>
                    <td className="py-2 text-right font-semibold">{totDisplay}</td>
                  </tr>
                  <tr className="border-b" style={{ borderColor: "var(--ui-line)" }}>
                    <td className="py-2 font-bold ui-text-success">Amount Paid</td>
                    <td className="py-2 text-right font-bold ui-text-success">
                      {inr(p.amount_paid || 0)}
                    </td>
                  </tr>
                  <tr>
                    <td className={`py-2 font-bold ${remClass}`}>{remLabel}</td>
                    <td className={`py-2 text-right font-bold ${remClass}`}>
                      {remDisplay}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="py-3 text-xs flex justify-between ui-muted">
              <span>
                Payment Mode: <strong>{p.payment_mode || "Cash"}</strong>
              </span>
              <span>{p.remarks ? `Note: ${p.remarks}` : ""}</span>
            </div>
            <div
              className="grid grid-cols-2 gap-8 pt-10 mt-6 border-t text-center text-xs"
              style={{ borderColor: "var(--ui-line)" }}
            >
              <div>
                <div
                  className="border-b mb-1 pb-4"
                  style={{ borderColor: "var(--ui-line)" }}
                />
                <p className="ui-muted">Staff Signature</p>
              </div>
              <div>
                <div
                  className="border-b mb-1 pb-4"
                  style={{ borderColor: "var(--ui-line)" }}
                />
                <p className="ui-muted">Authorized Signatory / Seal</p>
              </div>
            </div>
          </div>
        </div>
        <div className="ui-modal-foot no-print">
          <button type="button" className="ui-btn" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="ui-btn ui-btn-primary"
            onClick={() => window.print()}
          >
            <i className="fa-solid fa-print" /> Print
          </button>
        </div>
      </div>
    </div>
  );
}
