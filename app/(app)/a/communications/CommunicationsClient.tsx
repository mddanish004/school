"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { apiRequest, showLoading } from "@/lib/client";
import { dmy, fillTemplate, todayISO, waLink } from "@/lib/format";
import { AUDIENCE_OPTIONS, type Announcement, type Settings } from "@/lib/types";
import { useModalA11y } from "@/lib/useModalA11y";

type ParentMini = {
  id: string;
  name: string;
  cls: string;
  sec: string;
  phone: string;
  parent: string;
};

type Props = {
  settings: Settings;
  parents: ParentMini[];
  announcements: Announcement[];
};

const inputClass =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 outline-none transition-[border-color,box-shadow]";

export default function CommunicationsClient({
  settings,
  parents,
  announcements,
}: Props) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState("All School");
  const [important, setImportant] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<Announcement | null>(null);
  const [waAnn, setWaAnn] = useState<Announcement | null>(null);
  const waModalRef = useModalA11y<HTMLDivElement>(Boolean(waAnn), () => {
    setWaAnn(null);
    window.location.reload();
  });
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());

  async function createAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    showLoading(true);
    const res = await apiRequest("/api/announcements", {
      method: "POST",
      body: JSON.stringify({
        title,
        date,
        message,
        audience,
        important: important ? "Yes" : "No",
      }),
    });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert(res.data.message || "Failed to create announcement.");
      return;
    }
    setTitle("");
    setDate("");
    setMessage("");
    setAudience("All School");
    setImportant(false);
    router.refresh();
  }

  function startEdit(a: Announcement) {
    setEditingId(a.id);
    setEditData({ ...a });
  }

  async function saveEdit() {
    if (!editData) return;
    showLoading(true);
    const res = await apiRequest(`/api/announcements/${editData.id}`, {
      method: "PUT",
      body: JSON.stringify(editData),
    });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert(res.data.message || "Update failed");
      return;
    }
    setEditingId(null);
    setEditData(null);
    router.refresh();
  }

  async function deleteRow(a: Announcement) {
    if (!confirm(`Delete announcement "${a.title}"? This cannot be undone.`)) return;
    showLoading(true);
    const res = await apiRequest(`/api/announcements/${a.id}`, {
      method: "DELETE",
    });
    showLoading(false);
    if (!res.ok || res.data.status === "error") {
      alert(res.data.message || "Delete failed");
      return;
    }
    router.refresh();
  }

  function annText(a: Announcement) {
    return fillTemplate(
      "announcement",
      { title: a.title, message: a.message, date: dmy(a.date), class: a.audience },
      settings
    );
  }

  function audienceParents(aud: string) {
    const value = String(aud || "").trim();
    let m = value.match(/^Class\s+(\S+)$/i);
    if (m) return parents.filter((p) => p.cls === m![1]);
    m = value.match(/^(\S+)\s+(\S+)$/);
    if (m)
      return parents.filter(
        (p) =>
          p.cls === m![1].replace(/(st|nd|rd|th)$/i, "") && p.sec === m![2]
      );
    return [];
  }

  function openWhatsAppShare(a: Announcement) {
    setWaAnn(a);
    setSentIds(new Set());
  }

  function markParentSent(p: ParentMini) {
    if (!waAnn) return;
    if (!sentIds.size) {
      apiRequest("/api/notify", {
        method: "POST",
        body: JSON.stringify({ docname: "Announcements", id: waAnn.id }),
      }).catch(() => {});
    }
    setSentIds((prev) => {
      const next = new Set(prev);
      next.add(p.id);
      return next;
    });
  }

  const waList = useMemo(() => (waAnn ? audienceParents(waAnn.audience) : []), [waAnn, parents]);
  const withPhone = waList.filter((p) => p.phone);
  const nextParent = withPhone.find((p) => !sentIds.has(p.id));

  function openNextParent() {
    if (!waAnn || !nextParent) return;
    window.open(waLink(nextParent.phone, annText(waAnn), settings.whatsapp_country_code), "_blank");
    markParentSent(nextParent);
  }

  return (
    <div className="ui-page" id="page-parent">
      <div className="mx-auto w-full max-w-6xl">
        <div className="fuzen-html-div" id="fuzen-block-compose">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow mb-8">
            <h2 className="text-2xl font-semibold text-slate-800 mb-6">
              Create Announcement
            </h2>
            <form id="create-announcement-form" onSubmit={createAnnouncement}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2" htmlFor="communicationsclient-field-71">
                    Title
                  </label>
                  <input id="communicationsclient-field-71"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Announcement Title"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2" htmlFor="communicationsclient-field-70">
                    Date
                  </label>
                  <input id="communicationsclient-field-70"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2" htmlFor="communicationsclient-field-69">
                  Message
                </label>
                <textarea id="communicationsclient-field-69"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type your message here..."
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6 items-center">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2" htmlFor="communicationsclient-field-68">
                    Audience
                  </label>
                  <select id="communicationsclient-field-68"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className={inputClass}
                  >
                    {AUDIENCE_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-6">
                  <label className="inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={important}
                      onChange={(e) => setImportant(e.target.checked)}
                      className="w-4 h-4 text-blue-600 bg-slate-100 border-slate-300 rounded focus:ring-blue-500"
                    />
                    <span className="ml-2 text-sm font-medium text-slate-700">
                      Mark as Important
                    </span>
                  </label>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="bg-blue-700 hover:bg-blue-800 text-white px-6 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm focus:ring-4 focus:ring-blue-300 flex items-center gap-2"
                >
                  <i className="fa-solid fa-floppy-disk" /> Save Announcement
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="fuzen-html-div" id="fuzen-block-history">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <i className="fa-solid fa-bullhorn text-slate-500" />
                <h2 className="text-xl font-semibold text-slate-800">Announcements</h2>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table
                id="announcements-table"
                className="w-full text-left border-collapse"
              >
                <thead>
                  <tr>
                    <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-4 py-3 border-b border-slate-200 w-10" />
                    <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                      Date
                    </th>
                    <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                      Title &amp; Message
                    </th>
                    <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200">
                      Audience
                    </th>
                    <th className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider px-6 py-3 border-b border-slate-200 w-48">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {announcements.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center">
                        <div className="text-slate-400 mb-2">
                          <i className="fa-solid fa-bullhorn text-3xl" />
                        </div>
                        <div className="text-sm text-slate-500">
                          No announcements have been created yet.
                        </div>
                      </td>
                    </tr>
                  )}
                  {announcements.map((a) => {
                    const editing = editingId === a.id && editData;
                    return (
                      <tr key={a.id} data-id={a.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-center">
                          {a.important === "Yes" && (
                            <i className="fa-solid fa-star text-amber-500" title="Important" />
                          )}
                        </td>
                        <td className="px-6 py-3 text-sm text-slate-700" data-field="date">
                          {editing ? (
                            <input
                              type="date"
                              value={editData!.date}
                              onChange={(e) =>
                                setEditData({ ...editData!, date: e.target.value })
                              }
                              className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded block w-full p-1"
                            />
                          ) : (
                            dmy(a.date)
                          )}
                        </td>
                        <td className="px-6 py-3">
                          {editing ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={editData!.title}
                                onChange={(e) =>
                                  setEditData({ ...editData!, title: e.target.value })
                                }
                                className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded block w-full p-1"
                              />
                              <textarea
                                rows={3}
                                value={editData!.message}
                                onChange={(e) =>
                                  setEditData({ ...editData!, message: e.target.value })
                                }
                                className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded block w-full p-1"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="text-sm font-semibold text-slate-900">
                                {a.title}
                              </div>
                              <div className="text-sm text-slate-600 whitespace-pre-wrap">
                                {a.message}
                              </div>
                            </>
                          )}
                        </td>
                        <td className="px-6 py-3 text-sm text-slate-700">
                          {editing ? (
                            <select
                              value={editData!.audience}
                              onChange={(e) =>
                                setEditData({ ...editData!, audience: e.target.value })
                              }
                              className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded block w-full p-1"
                            >
                              {(AUDIENCE_OPTIONS.includes(editData!.audience)
                                ? AUDIENCE_OPTIONS
                                : [...AUDIENCE_OPTIONS, editData!.audience]
                              ).map((o) => (
                                <option key={o} value={o}>
                                  {o}
                                </option>
                              ))}
                            </select>
                          ) : (
                            a.audience
                          )}
                        </td>
                        <td className="px-6 py-3 text-sm text-slate-700">
                          {editing ? (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={saveEdit}
                                className="text-green-600 hover:text-green-800"
                                title="Save" aria-label="Save changes"
                              >
                                <i className="fa-solid fa-check" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(null);
                                  setEditData(null);
                                }}
                                className="text-slate-500 hover:text-slate-700"
                                title="Cancel" aria-label="Cancel editing"
                              >
                                <i className="fa-solid fa-times" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => openWhatsAppShare(a)}
                                className="text-green-600 hover:text-green-800"
                                title="Send on WhatsApp" aria-label="Send announcement on WhatsApp"
                              >
                                <i className="fa-brands fa-whatsapp text-lg" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startEdit(a)}
                                className="edit-btn text-blue-600 hover:text-blue-800"
                                title="Edit"
                              >
                                <i className="fa-solid fa-edit" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteRow(a)}
                                className="delete-btn text-red-600 hover:text-red-800"
                                title="Delete" aria-label="Delete announcement"
                              >
                                <i className="fa-solid fa-trash" />
                              </button>
                            </div>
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

        {waAnn && (
          <div
            className="fuzen-html-div fixed inset-0 z-[900] flex items-center justify-center bg-slate-900/50"
            id="wa-parents-modal"
          >
            <div
              ref={waModalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="wa-modal-title"
              tabIndex={-1}
              className="ui-dialog-panel bg-white rounded-xl shadow-lg w-full max-w-lg mx-4 max-h-[90vh] flex flex-col"
            >
              <div className="p-5 border-b border-slate-200 flex justify-between items-start gap-3">
                <div>
                  <h3
                    className="text-lg font-semibold text-slate-800"
                    id="wa-modal-title"
                  >
                    Send on WhatsApp
                  </h3>
                  <p className="text-xs text-slate-500" id="wa-parents-title">
                    {waAnn.title} → {waAnn.audience}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setWaAnn(null);
                    window.location.reload();
                  }}
                  aria-label="Close dialog"
                  className="ui-icon-btn ui-btn ui-btn-ghost"
                >
                  <i className="fa-solid fa-times text-xl" aria-hidden="true" />
                </button>
              </div>
              <div className="p-5 overflow-y-auto">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm whitespace-pre-wrap text-slate-700 mb-3" id="wa-parents-preview">
                  {annText(waAnn)}
                </div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-500" id="wa-parents-count">
                    {sentIds.size} of {withPhone.length} parents opened
                  </span>
                </div>
                <button
                  type="button"
                  id="wa-parents-next"
                  onClick={openNextParent}
                  disabled={!nextParent}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-3 rounded-lg text-sm font-medium mb-3"
                >
                  {nextParent
                    ? `Open next parent (${withPhone.length - sentIds.size} left)`
                    : "All parents opened"}
                </button>
                <div className="divide-y divide-slate-100" id="wa-parents-list">
                  {waList.map((p) =>
                    p.phone ? (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 py-2"
                      >
                        <div>
                          <div className="text-sm font-medium text-slate-800">
                            {p.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {p.parent || "Parent"} · {p.phone}
                          </div>
                        </div>
                        <a
                          href={waLink(p.phone, annText(waAnn), settings.whatsapp_country_code)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => markParentSent(p)}
                          className={`text-xs font-medium px-3 py-2 rounded-lg ${
                            sentIds.has(p.id)
                              ? "bg-slate-100 text-slate-600"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          <i className="fa-brands fa-whatsapp" />{" "}
                          {sentIds.has(p.id) ? "Opened" : "Send"}
                        </a>
                      </div>
                    ) : (
                      <div
                        key={p.id}
                        className="flex items-center justify-between py-2"
                      >
                        <div className="text-sm text-slate-800">{p.name}</div>
                        <span className="text-xs text-slate-400">No phone</span>
                      </div>
                    )
                  )}
                  {waList.length === 0 && (
                    <p className="text-sm text-slate-500 py-3">
                      No active students in this audience.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
