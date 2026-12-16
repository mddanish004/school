export type VmSettings = {
  school_name?: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  affiliation_board?: string;
  udise_code?: string;
  current_academic_year?: string;
  academic_year_start_month?: number;
  whatsapp_country_code?: string;
  language?: string;
  receipt_prefix?: string;
  receipt_next_number?: number;
  grade_scale?: { label: string; min: string | number }[];
  whatsapp_template_absence?: string;
  whatsapp_template_receipt?: string;
  whatsapp_template_reminder?: string;
  whatsapp_template_announcement?: string;
};

export const VM_DEFAULTS: Record<string, string> = {
  absence:
    "Dear parent, {{student_name}} (Class {{class}}) was marked absent today, {{date}}. {{school_name}}",
  receipt:
    "Receipt {{receipt_no}}: Rs {{amount}} received on {{date}} for {{student_name}}, {{fee_types}}. Balance Rs {{balance}}. Thank you. {{school_name}}",
  reminder:
    "Dear parent, Rs {{balance}} is due for {{student_name}} (Class {{class}}) since {{due_date}}. Please pay at the school office. {{school_name}}",
  announcement: "{{title}}\n{{message}}\n- {{school_name}}",
};

export function amt(value: unknown): string {
  const v = Number(value) || 0;
  return v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export function inr(value: unknown): string {
  return `₹${amt(value)}`;
}

export function signedInr(value: number): string {
  if (value < 0) return `-₹${amt(Math.abs(value))}`;
  return `₹${amt(value)}`;
}

export function dmy(iso: unknown): string {
  const s = String(iso || "");
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return s;
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function currentMonthISO(): string {
  return todayISO().slice(0, 7);
}

export function monthLabel(ym: string): string {
  const [y, m] = String(ym || "").split("-").map(Number);
  if (!y || !m) return ym || "";
  return new Date(y, m - 1, 1).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export function dayLabel(iso: string): string {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  if (!y || !m || !d) return iso || "";
  return new Date(y, m - 1, d).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function phoneDigits(phone: unknown, cc = "91"): string {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.length === 11 && d.charAt(0) === "0") d = d.slice(1);
  if (d.length === 10) d = cc + d;
  return d;
}

export function waLink(
  phone: unknown,
  text: string,
  cc = "91"
): string {
  const p = phoneDigits(phone, cc);
  return p ? `https://wa.me/${p}${text ? `?text=${encodeURIComponent(text)}` : ""}` : "#";
}

export function fillTemplate(
  kind: string,
  vals: Record<string, unknown>,
  settings?: VmSettings
): string {
  const key = `whatsapp_template_${kind}` as keyof VmSettings;
  const custom = settings ? String(settings[key] || "").trim() : "";
  const tpl = custom || VM_DEFAULTS[kind] || "";
  const merged: Record<string, unknown> = {
    school_name: settings?.school_name || "Kilkari The Education Point",
    ...vals,
  };
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) =>
    merged[k] != null ? String(merged[k]) : ""
  );
}

export function initials(name: string): string {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

export function relationLabel(gender: unknown, fallback = "S/O or D/O"): string {
  const g = String(gender || "").toLowerCase().trim();
  if (g === "female" || g === "girl" || g === "f") return "D/O";
  if (g === "male" || g === "boy" || g === "m") return "S/O";
  return fallback;
}

export function displayTitle(student: {
  name: string;
  gender?: string;
  father_name?: string;
  roll_no?: string;
}): string {
  const rel = relationLabel(student.gender, "S/O or D/O");
  return `${student.name} | ${rel}: ${student.father_name || "-"} | Roll: ${
    student.roll_no || "-"
  }`;
}

export function escapeHtml(value: unknown): string {
  const s = value == null ? "" : String(value);
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );
}

export function classLabel(className: string, section: string): string {
  return `${className}${section ? ` - ${section}` : ""}`;
}

export function classDisplay(className: string): string {
  const s = String(className || "");
  return s.replace("-", " - ");
}

export function pick<T extends Record<string, unknown>>(
  obj: T,
  keys: string[]
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = obj[k];
  return out;
}
