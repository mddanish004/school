"use client";

import { useState } from "react";
import { apiRequest, showLoading } from "@/lib/client";
import { VM_DEFAULTS } from "@/lib/format";
import type { Settings } from "@/lib/types";

const inputClass =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 outline-none transition-[border-color,box-shadow]";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function SettingsClient({ settings }: { settings: Settings }) {
  const [form, setForm] = useState({
    school_name: settings.school_name || "",
    address: settings.address || "",
    phone: settings.phone || "",
    email: settings.email || "",
    affiliation_board: settings.affiliation_board || "CBSE",
    udise_code: settings.udise_code || "",
    current_academic_year: settings.current_academic_year || "2026-27",
    academic_year_start_month: String(settings.academic_year_start_month || 4),
    whatsapp_country_code: settings.whatsapp_country_code || "91",
    language: settings.language || "English",
    receipt_prefix: settings.receipt_prefix || "REC-",
    receipt_next_number: String(settings.receipt_next_number || 1),
    whatsapp_template_absence: settings.whatsapp_template_absence || "",
    whatsapp_template_receipt: settings.whatsapp_template_receipt || "",
    whatsapp_template_reminder: settings.whatsapp_template_reminder || "",
    whatsapp_template_announcement: settings.whatsapp_template_announcement || "",
  });
  const [grades, setGrades] = useState(
    settings.grade_scale && settings.grade_scale.length
      ? settings.grade_scale.map((g) => ({
          label: String(g.label ?? ""),
          min: String(g.min ?? ""),
        }))
      : [
          { label: "A1", min: "91" },
          { label: "A2", min: "81" },
          { label: "B1", min: "71" },
          { label: "B2", min: "61" },
          { label: "C1", min: "51" },
        ]
  );
  const [logo, setLogo] = useState(settings.logo || "");
  const [saving, setSaving] = useState(false);

  function update(k: keyof typeof form, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function onLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    showLoading(true);
    const res = await apiRequest<{ url?: string }>("/api/uploads", {
      method: "POST",
      body: formData,
    });
    showLoading(false);
    if (!res.ok || !res.data.url) {
      alert("Error uploading logo: " + (res.data.message || "Unknown error"));
      return;
    }
    setLogo(res.data.url);
  }

  function updateGrade(index: number, field: "label" | "min", value: string) {
    setGrades((prev) =>
      prev.map((g, i) => (i === index ? { ...g, [field]: value } : g))
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!form.school_name.trim()) {
      alert("School name is required.");
      return;
    }
    setSaving(true);
    showLoading(true);
    const res = await apiRequest("/api/settings", {
      method: "PUT",
      body: JSON.stringify({
        ...form,
        logo,
        academic_year_start_month: Number(form.academic_year_start_month) || 4,
        receipt_next_number: Number(form.receipt_next_number) || 1,
        grade_scale: grades,
      }),
    });
    showLoading(false);
    setSaving(false);
    if (!res.ok || res.data.status === "error") {
      alert("Error saving settings: " + (res.data.message || "Unknown error"));
      return;
    }
    alert("Settings saved.");
    window.location.reload();
  }

  const textareaClass =
    "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 outline-none transition-[border-color,box-shadow]";

  return (
    <div
      className="ui-page"
      id="page-parent"
    >
      <div className="w-full" id="fuzen-settings-container">
        <div className="fuzen-html-div mb-6" id="fuzen-settings-header">
          <h1 className="text-3xl font-bold text-slate-900">School Settings</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage your school&apos;s profile, academic preferences, and
            communication templates.
          </p>
        </div>

        <div className="fuzen-html-div" id="fuzen-settings-form-container">
          <form id="fuzen-school-settings-form" onSubmit={submit}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="fuzen-html-div" id="fuzen-section-general">
                <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow h-full">
                  <h2 className="text-xl font-semibold text-slate-800 mb-4 pb-2 border-b border-slate-100">
                    General Information
                  </h2>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-38">
                        School Name <span className="text-red-500">*</span>
                      </label>
                      <input id="settingsclient-field-38"
                        type="text"
                        required
                        value={form.school_name}
                        onChange={(e) => update("school_name", e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label
                        className="block text-sm font-medium text-slate-700 mb-1"
                        htmlFor="settings-logo"
                      >
                        Logo
                      </label>
                      {logo && (
                        <div className="mb-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={logo}
                            className="h-16 w-auto object-contain border border-slate-200 rounded p-1"
                            alt="Current Logo"
                          />
                        </div>
                      )}
                      <input
                        id="settings-logo"
                        type="file"
                        name="logo"
                        accept="image/*"
                        onChange={onLogoChange}
                        className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 outline-none transition-[border-color,box-shadow]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-37">
                        Address
                      </label>
                      <textarea id="settingsclient-field-37"
                        rows={2}
                        value={form.address}
                        onChange={(e) => update("address", e.target.value)}
                        className={textareaClass}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-36">
                          Phone
                        </label>
                        <input id="settingsclient-field-36"
                          type="text"
                          value={form.phone}
                          onChange={(e) => update("phone", e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-35">
                          Email
                        </label>
                        <input id="settingsclient-field-35"
                          type="email"
                          value={form.email}
                          onChange={(e) => update("email", e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-34">
                          Affiliation Board
                        </label>
                        <select id="settingsclient-field-34"
                          value={form.affiliation_board}
                          onChange={(e) => update("affiliation_board", e.target.value)}
                          className={inputClass}
                        >
                          {["CBSE", "ICSE", "State Board", "Other"].map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-33">
                          UDISE Code
                        </label>
                        <input id="settingsclient-field-33"
                          type="text"
                          value={form.udise_code}
                          onChange={(e) => update("udise_code", e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="fuzen-html-div flex flex-col gap-6"
                id="fuzen-section-academic"
              >
                <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                  <h2 className="text-xl font-semibold text-slate-800 mb-4 pb-2 border-b border-slate-100">
                    Academic &amp; Financial
                  </h2>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-32">
                          Current Academic Year
                        </label>
                        <input id="settingsclient-field-32"
                          type="text"
                          placeholder="e.g. 2026-27"
                          value={form.current_academic_year}
                          onChange={(e) =>
                            update("current_academic_year", e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-31">
                          Academic Year Starts In
                        </label>
                        <select id="settingsclient-field-31"
                          value={form.academic_year_start_month}
                          onChange={(e) =>
                            update("academic_year_start_month", e.target.value)
                          }
                          className={inputClass}
                        >
                          {MONTHS.map((m, i) => (
                            <option key={m} value={String(i + 1)}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-30">
                          WhatsApp Country Code
                        </label>
                        <input id="settingsclient-field-30"
                          type="text"
                          placeholder="91"
                          value={form.whatsapp_country_code}
                          onChange={(e) =>
                            update("whatsapp_country_code", e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-29">
                          Language
                        </label>
                        <select id="settingsclient-field-29"
                          value={form.language}
                          onChange={(e) => update("language", e.target.value)}
                          className={inputClass}
                        >
                          <option value="English">English</option>
                          <option value="Hindi">Hindi</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-28">
                          Receipt Prefix
                        </label>
                        <input id="settingsclient-field-28"
                          type="text"
                          placeholder="e.g. REC-"
                          value={form.receipt_prefix}
                          onChange={(e) => update("receipt_prefix", e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-27">
                          Receipt Next Number
                        </label>
                        <input id="settingsclient-field-27"
                          type="number"
                          value={form.receipt_next_number}
                          onChange={(e) =>
                            update("receipt_next_number", e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow flex-1">
                  <h2 className="text-xl font-semibold text-slate-800 mb-4 pb-2 border-b border-slate-100">
                    Grade Scale
                  </h2>
                  <div
                    className="fuzen-html-div overflow-x-auto"
                    id="fuzen-grade-scale-container"
                  >
                    <table className="w-full text-left mb-3">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider border-b border-slate-200">
                          <th className="px-3 py-2">Grade Label</th>
                          <th className="px-3 py-2">Min Percent (%)</th>
                          <th className="px-3 py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody id="grade-scale-body">
                        {grades.map((g, i) => (
                          <tr
                            key={i}
                            className="border-b border-slate-100 hover:bg-slate-50 transition-colors"
                          >
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                aria-label={`Grade label ${i + 1}`}
                                value={g.label}
                                onChange={(e) =>
                                  updateGrade(i, "label", e.target.value)
                                }
                                className="bg-white border border-slate-300 text-slate-900 text-sm rounded-md focus:ring-blue-500 focus:border-blue-500 block w-full p-1.5 outline-none transition-[border-color,box-shadow]"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                aria-label={`Minimum percent for ${g.label || `grade ${i + 1}`}`}
                                value={g.min}
                                onChange={(e) =>
                                  updateGrade(i, "min", e.target.value)
                                }
                                className="bg-white border border-slate-300 text-slate-900 text-sm rounded-md focus:ring-blue-500 focus:border-blue-500 block w-full p-1.5 outline-none transition-[border-color,box-shadow]"
                              />
                            </td>
                            <td className="px-2 py-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setGrades((prev) =>
                                    prev.filter((_, idx) => idx !== i)
                                  )
                                }
                                aria-label={`Delete grade ${g.label || i + 1}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 hover:text-red-700"
                              >
                                <i className="fa-solid fa-times" aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <button
                      type="button"
                      onClick={() =>
                        setGrades((prev) => [...prev, { label: "New", min: "0" }])
                      }
                      className="text-blue-600 hover:text-blue-800 font-medium transition-colors text-sm"
                    >
                      <i className="fa-solid fa-plus mr-1" /> Add Grade
                    </button>
                  </div>
                </div>
              </div>

              <div
                className="fuzen-html-div col-span-1 lg:col-span-2"
                id="fuzen-section-whatsapp"
              >
                <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                  <h2 className="text-xl font-semibold text-slate-800 mb-1 pb-2 border-b border-slate-100">
                    WhatsApp Message Templates
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    Leave a box empty to use the standard message shown in it. Words
                    in double curly brackets are filled in for each message.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {[
                      {
                        key: "whatsapp_template_absence" as const,
                        label: "Absence Alert",
                        defaultKey: "absence",
                        placeholders:
                          "{{student_name}} {{class}} {{date}} {{school_name}}",
                      },
                      {
                        key: "whatsapp_template_receipt" as const,
                        label: "Fee Receipt",
                        defaultKey: "receipt",
                        placeholders:
                          "{{receipt_no}} {{amount}} {{date}} {{student_name}} {{class}} {{fee_types}} {{balance}} {{school_name}}",
                      },
                      {
                        key: "whatsapp_template_reminder" as const,
                        label: "Fee Reminder",
                        defaultKey: "reminder",
                        placeholders:
                          "{{balance}} {{student_name}} {{class}} {{due_date}} {{school_name}}",
                      },
                      {
                        key: "whatsapp_template_announcement" as const,
                        label: "General Announcement",
                        defaultKey: "announcement",
                        placeholders: "{{title}} {{message}} {{date}} {{school_name}}",
                      },
                    ].map((t) => (
                      <div key={t.key}>
                        <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="settingsclient-field-26">
                          {t.label}
                        </label>
                        <textarea id="settingsclient-field-26"
                          rows={3}
                          value={form[t.key]}
                          onChange={(e) => update(t.key, e.target.value)}
                          placeholder={VM_DEFAULTS[t.defaultKey]}
                          className={textareaClass}
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          Placeholders: {t.placeholders}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div
                className="fuzen-html-div col-span-1 lg:col-span-2 flex flex-col-reverse sm:flex-row justify-between items-center mt-2 gap-4"
                id="fuzen-section-actions"
              >
                <span />
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-blue-700 hover:bg-blue-800 text-white px-8 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm focus:ring-4 focus:ring-blue-300 w-full sm:w-auto"
                >
                  <i className="fa-solid fa-floppy-disk mr-2" /> Save Settings
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
