"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth/client";

const NAV_ITEMS = [
  { href: "/a/dashboard", label: "Dashboard", icon: "fa-columns" },
  { href: "/a/student-directory", label: "Student Directory", icon: "fa-user-graduate" },
  { href: "/a/fee-management", label: "Fee Management", icon: "fa-rupee-sign" },
  { href: "/a/classes", label: "Classes", icon: "fa-chalkboard" },
  { href: "/a/timetable", label: "Timetable", icon: "fa-clock" },
  { href: "/a/team-management", label: "Staff & Payroll", icon: "fa-users-cog" },
  { href: "/a/school-settings", label: "School Settings", icon: "fa-cog" },
];

const ATTENDANCE_NAV_ITEMS = [
  { href: "/a/attendance-entry", label: "Attendance Entry", icon: "fa-calendar-check" },
  { href: "/a/team-management#attendance", label: "Staff Attendance", icon: "fa-user-check" },
];

function isActive(pathname: string, href: string, hash: string) {
  if (href === "/a/student-directory") {
    return (
      pathname === "/a/student-directory" ||
      pathname.startsWith("/a/student-details") ||
      pathname.startsWith("/a/import")
    );
  }
  if (href === "/a/team-management") {
    return pathname === href && hash !== "#attendance";
  }
  if (href === "/a/team-management#attendance") {
    return pathname === "/a/team-management" && hash === "#attendance";
  }
  return pathname === href;
}

export default function AppShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user: { name: string; email: string };
}) {
  const pathname = usePathname() || "";
  const [hash, setHash] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const initials =
    user.name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  async function signOut() {
    try {
      await authClient.signOut();
    } catch {
      // Fall through to sign-in; the route handler also clears the session.
    }
    window.location.assign("/users/sign_in");
  }

  useEffect(() => {
    const stored = localStorage.getItem("sidebarOpen");
    let open: boolean;
    if (stored !== null) {
      open = stored === "true";
      if (window.innerWidth < 768) open = false;
    } else {
      open = window.innerWidth >= 768;
    }
    setSidebarOpen(open);
    const onResize = () => {
      if (window.innerWidth < 768) setSidebarOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    setUserMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const syncHash = () => setHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [userMenuOpen]);

  const toggleSidebar = () => {
    const next = !sidebarOpen;
    setSidebarOpen(next);
    localStorage.setItem("sidebarOpen", String(next));
  };

  const closeOnMobile = () => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--ui-bg)] text-[var(--ui-ink)] antialiased">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--ui-primary)] focus:shadow-lg"
      >
        Skip to content
      </a>
      <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3 sm:px-5">
        <div className="flex items-center gap-1">
          <button
            id="toggleSidebarButton"
            type="button"
            aria-controls="drawer-navigation"
            aria-expanded={sidebarOpen}
            onClick={toggleSidebar}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-[background-color,color,transform] duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 active:scale-[0.97]"
          >
            <i className="fa-solid fa-bars text-[17px]" aria-hidden="true" />
            <span className="sr-only">Toggle sidebar</span>
          </button>
          <Link href="/a/dashboard" className="ml-2 flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt=""
              className="h-8 w-8 rounded-lg object-contain"
            />
            <span className="text-[13px] font-bold tracking-tight text-slate-900 sm:text-[17px]">
              Kilkari The Education Point
            </span>
          </Link>
        </div>

        <div className="relative flex items-center gap-2">
          <button
            type="button"
            id="user-menu-button"
            aria-expanded={userMenuOpen}
            onClick={() => setUserMenuOpen((v) => !v)}
            className="flex cursor-pointer items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-[background-color,transform] duration-150 ease-out hover:bg-slate-100 active:scale-[0.97] sm:pr-3"
          >
            <span
              className="grid h-8 w-8 place-items-center rounded-full bg-[var(--ui-primary-soft)] text-xs font-bold text-[var(--ui-primary)]"
              aria-hidden="true"
            >
              {initials}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block text-[13px] font-semibold leading-tight text-slate-900">
                {user.name}
              </span>
              <span className="block text-[11px] leading-tight text-slate-500">
                Administrator
              </span>
            </span>
            <i className="fa-solid fa-chevron-down hidden text-[10px] text-slate-400 sm:block" />
          </button>

          {userMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setUserMenuOpen(false)}
                aria-hidden="true"
              />
              <div
                className="ui-menu absolute right-0 top-12 z-50 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-[var(--ui-shadow-lg)]"
                id="dropdown"
              >
                <div className="border-b border-slate-100 px-4 py-3">
                  <span className="block text-sm font-semibold text-slate-900">
                    {user.name}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {user.email}
                  </span>
                </div>
                <Link
                  className="block px-4 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-50"
                  href="/users/234615"
                >
                  <i className="fa-solid fa-user mr-2.5 w-4 text-slate-400" />
                  My Profile
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="block w-full px-4 py-2.5 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <i className="fa-solid fa-right-from-bracket mr-2.5 w-4 text-slate-400" />
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      <div className="relative flex flex-1 overflow-hidden">
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-slate-900/30 md:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        <aside
          id="drawer-navigation"
          aria-label="Sidenav"
          className={`fixed inset-y-0 left-0 top-14 z-40 flex w-60 flex-col border-r border-slate-200 bg-white transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] md:static md:top-auto ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full md:hidden"
          }`}
        >
          <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-5" aria-label="Primary">
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              Workspace
            </p>
            <ul className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const active = isActive(pathname, item.href, hash);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={closeOnMobile}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                        active
                          ? "bg-[var(--ui-primary-soft)] font-semibold text-[var(--ui-primary)]"
                          : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <i
                        className={`fa-solid ${item.icon} w-4 text-center text-[13px] ${
                          active ? "text-[var(--ui-primary)]" : "text-slate-400"
                        }`}
                      />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Attendance
              </p>
              <ul className="space-y-1">
                {ATTENDANCE_NAV_ITEMS.map((item) => {
                  const active = isActive(pathname, item.href, hash);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={closeOnMobile}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                          active
                            ? "bg-[var(--ui-primary-soft)] font-semibold text-[var(--ui-primary)]"
                            : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        <i
                          className={`fa-solid ${item.icon} w-4 text-center text-[13px] ${
                            active ? "text-[var(--ui-primary)]" : "text-slate-400"
                          }`}
                        />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </nav>
          <div className="border-t border-slate-200 p-3">
            <button
              type="button"
              onClick={signOut}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <i className="fa-solid fa-right-from-bracket w-4 text-center text-[13px] text-slate-400" />
              <span>Log out</span>
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <main id="main-content" className="flex-1 overflow-y-auto">
            {children}
          </main>
        </div>
      </div>

      <GlobalOverlays />
    </div>
  );
}

function GlobalOverlays() {
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<
    { id: number; message: string; tone?: string }[]
  >([]);

  useEffect(() => {
    const onLoading = (e: Event) => {
      const ce = e as CustomEvent;
      setLoading(Boolean(ce.detail));
    };
    const onToast = (e: Event) => {
      const ce = e as CustomEvent<{ message: string; tone?: string }>;
      const id = Date.now() + Math.random();
      setToasts((prev) => [
        ...prev,
        { id, message: ce.detail.message, tone: ce.detail.tone },
      ]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3400);
    };
    window.addEventListener("vm-loading", onLoading);
    window.addEventListener("vm-toast", onToast);
    return () => {
      window.removeEventListener("vm-loading", onLoading);
      window.removeEventListener("vm-toast", onToast);
    };
  }, []);

  return (
    <>
      <div
        id="loadingOverlay"
        className="spinner-overlay"
        role="status"
        aria-label="Loading"
        style={{ display: loading ? "flex" : "none" }}
      >
        <div className="spinner" />
      </div>
      <div id="ui-toasts" role="status" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`ui-toast ${t.tone === "success" ? "is-success" : t.tone === "danger" ? "is-danger" : ""}`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </>
  );
}
