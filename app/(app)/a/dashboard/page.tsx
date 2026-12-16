import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { getAnnouncements, getDashboardData } from "@/lib/data";
import { classDisplay, dmy, inr } from "@/lib/format";
import { announcementsQuery, realtime } from "@/lib/realtime/server";
import LiveAnnouncements from "@/components/LiveAnnouncements";

async function DashboardData() {
  await connection();
  const data = await getDashboardData();
  const [{ data: session }, announcements, sealedQuery] = await Promise.all([
    auth.getSession(),
    getAnnouncements(),
    realtime.seal({ query: announcementsQuery() }),
  ]);
  const userName = session?.user?.name || session?.user?.email || "there";
  const {
    totalStudents,
    totalStaff,
    activeStaffCount,
    totalDue,
    collectedThisMonth,
    monthName,
    recentReceipts,
    pendingDues,
  } = data;

  const quickLinks = [
    {
      href: "/a/student-directory",
      title: "Student Directory",
      text: "Manage student profiles, parents, roll numbers, and transport details.",
      icon: "fa-user-graduate",
    },
    {
      href: "/a/fee-management",
      title: "Fee Management",
      text: "Generate fee bills, collect payments, and manage uniform & book billing.",
      icon: "fa-file-invoice-dollar",
    },
    {
      href: "/a/team-management",
      title: "Staff & Payroll",
      text: "View the staff directory, monthly salaries, and opening balance dues.",
      icon: "fa-users-cog",
    },
    {
      href: "/a/classes",
      title: "Classes & Sections",
      text: "Configure class levels, sections, class teachers, and promotions.",
      icon: "fa-chalkboard",
    },
    {
      href: "/a/school-settings",
      title: "School Settings",
      text: "Update school name, contact details, currency, and receipt settings.",
      icon: "fa-cog",
    },
  ];

  return (
    <div className="ui-page">
      <div className="ui-page-head">
        <div>
          <h1 className="ui-page-title">Welcome back, {userName}</h1>
          <p className="ui-page-sub">School administration and financial overview</p>
        </div>
        <div className="ui-actions">
          <Link href="/a/student-directory" className="ui-btn ui-btn-primary">
            <i className="fa-solid fa-user-graduate" /> Student Directory
          </Link>
          <Link href="/a/fee-management" className="ui-btn">
            <i className="fa-solid fa-rupee-sign" /> Fee Management
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/a/student-directory" className="ui-stat">
          <span className="ui-stat-icon">
            <i className="fa-solid fa-user-graduate" />
          </span>
          <span className="ui-stat-value">{totalStudents}</span>
          <span className="ui-stat-label">
            Total Students <i className="fa-solid fa-arrow-right" />
          </span>
        </Link>

        <Link href="/a/team-management" className="ui-stat">
          <span className="ui-stat-icon">
            <i className="fa-solid fa-user-tie" />
          </span>
          <span className="ui-stat-value">{totalStaff}</span>
          <span className="ui-stat-label">
            Total Staff <i className="fa-solid fa-arrow-right" />
          </span>
        </Link>

        <Link href="/a/fee-management" className="ui-stat is-danger">
          <span className="ui-stat-icon">
            <i className="fa-solid fa-exclamation-circle" />
          </span>
          <span className="ui-stat-value">{inr(totalDue)}</span>
          <span className="ui-stat-label">
            Total Outstanding Dues <i className="fa-solid fa-arrow-right" />
          </span>
        </Link>

        <Link href="/a/fee-management" className="ui-stat is-success">
          <span className="ui-stat-icon">
            <i className="fa-solid fa-rupee-sign" />
          </span>
          <span className="ui-stat-value">{inr(collectedThisMonth)}</span>
          <span className="ui-stat-label">
            Collected ({monthName}) <i className="fa-solid fa-arrow-right" />
          </span>
        </Link>
      </div>

      <section className="ui-card">
        <div className="ui-card-head">
          <div>
            <h2 className="ui-card-title">
              <i className="fa-solid fa-users-cog text-slate-400" /> Staff &amp; Payroll Status
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Manage team members, salaries, and opening salary balances
            </p>
          </div>
          <Link href="/a/team-management" className="ui-btn ui-btn-sm">
            Open Staff &amp; Payroll <i className="fa-solid fa-arrow-right" />
          </Link>
        </div>
        <div className="ui-card-body">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.06em] text-slate-500">
                  Active Staff
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                  {activeStaffCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Teachers, administration, and support team
                </p>
              </div>
              <span className="ui-stat-icon">
                <i className="fa-solid fa-id-badge" />
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.06em] text-slate-500">
                  Pending Staff Salary Dues
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-amber-700">
                  {inr(pendingDues)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Includes carry-forward opening balance &amp; unpaid salary
                </p>
              </div>
              <span className="ui-stat-icon is-warning">
                <i className="fa-solid fa-hand-holding-dollar" />
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="ui-card">
        <div className="ui-card-head">
          <div>
            <h2 className="ui-card-title">
              <i className="fa-solid fa-receipt text-slate-400" /> Recent Fee Collections
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Latest receipts issued with full student identification
            </p>
          </div>
          <Link href="/a/fee-management" className="ui-btn ui-btn-ghost ui-btn-sm">
            View all <i className="fa-solid fa-arrow-right" />
          </Link>
        </div>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Receipt #</th>
                <th>Student Identification</th>
                <th>Class</th>
                <th>Month</th>
                <th>Date</th>
                <th>Payment Method</th>
                <th className="ui-num">Amount</th>
              </tr>
            </thead>
            <tbody>
              {recentReceipts.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                    No fee collections recorded yet.
                  </td>
                </tr>
              )}
              {recentReceipts.map((r) => (
                <tr key={r.id}>
                  <td className="font-medium text-slate-900">{r.receipt_no}</td>
                  <td>
                    <div className="ui-cell-main">{r.student_name}</div>
                    <div className="ui-cell-sub">
                      S/O or D/O: {r.father_name || "-"} · Roll: {r.roll_no || "N/A"}
                    </div>
                  </td>
                  <td>{classDisplay(r.class_name)}</td>
                  <td>{r.fee_month || "—"}</td>
                  <td>{dmy(r.payment_date)}</td>
                  <td>
                    <span className="ui-chip is-plain">{r.payment_method}</span>
                  </td>
                  <td className="ui-num font-semibold text-slate-900">
                    {inr(r.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <LiveAnnouncements
        sealedQuery={sealedQuery}
        initialData={announcements.slice(0, 10).map((a) => ({
          id: a.id,
          title: a.title,
          date: a.date,
          message: a.message,
          audience: a.audience,
          important: a.important,
          posted_by: a.posted_by,
          sent_to_parents: a.sent_to_parents,
          created_at: a.created_at || "",
        }))}
      />

      <section>
        <h2 className="ui-section-title">Quick access</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="ui-card group block p-5 transition-colors hover:border-slate-300"
            >
              <div className="mb-2 flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-[var(--ui-primary-soft)] group-hover:text-[var(--ui-primary)]">
                  <i className={`fa-solid ${item.icon}`} />
                </span>
                <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
              </div>
              <p className="text-xs leading-relaxed text-slate-500">{item.text}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <DashboardData />
    </Suspense>
  );
}
