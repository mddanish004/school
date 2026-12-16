"use client";

import { useState } from "react";
import { apiRequest, showLoading } from "@/lib/client";
import type { UserProfile } from "@/lib/types";

export default function ProfileClient({ profile }: { profile: UserProfile }) {
  const [tab, setTab] = useState<"details" | "billing" | "account">("details");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    showLoading(true);
    const res = await apiRequest("/api/profile", {
      method: "PUT",
      body: JSON.stringify({ name }),
    });
    showLoading(false);
    if (res.ok) {
      alert("Profile updated.");
      window.location.reload();
    } else {
      alert("Could not update profile.");
    }
  }

  const tabs = [
    { id: "details" as const, label: "My Profile" },
    { id: "billing" as const, label: "Billing" },
    { id: "account" as const, label: "Manage Account" },
  ];

  return (
    <div className="ui-page">
      <div className="ui-page-head">
        <div>
          <h1 className="ui-page-title">Account</h1>
          <p className="ui-page-sub">Your profile and account preferences</p>
        </div>
      </div>

      <div className="ui-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`ui-tab ${tab === t.id ? "is-active" : ""}`}
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "details" && (
        <div className="ui-card is-flush">
          <div className="flex flex-col gap-5 border-b border-slate-200 p-6 sm:flex-row sm:items-center">
            <div className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-[var(--ui-primary-soft)] text-2xl font-bold text-[var(--ui-primary)]">
              {name ? name[0].toUpperCase() : "M"}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <h2 className="truncate text-xl font-semibold text-slate-900">{name}</h2>
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="ui-icon-btn ui-btn"
                  title="Edit Profile"
                  aria-label="Edit profile"
                >
                  <i className="fa-solid fa-pen text-xs" />
                </button>
              </div>
              <p className="mt-1 truncate text-sm text-slate-500">{profile.email}</p>
            </div>
          </div>

          {editing && (
            <form onSubmit={saveDetails} className="border-b border-slate-200 p-6">
              <label htmlFor="profile-name" className="ui-label">
                Name
              </label>
              <input
                id="profile-name"
                className="ui-input mt-1.5 max-w-sm"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <div className="mt-4 flex gap-2">
                <button type="submit" className="ui-btn ui-btn-primary ui-btn-sm">
                  Update details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setName(profile.name);
                    setEditing(false);
                  }}
                  className="ui-btn ui-btn-ghost ui-btn-sm"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="p-6">
            <p className="ui-section-title">Interested in</p>
            <span className="ui-chip is-plain">{profile.interested_in}</span>
          </div>
        </div>
      )}

      {tab === "billing" && (
        <div className="ui-card p-6">
          <h2 className="ui-card-title">Billing</h2>
          <p className="mt-2 max-w-prose text-sm text-slate-500">
            Your school workspace is active. AI credits and subscription billing
            are managed by the platform administrator.
          </p>
        </div>
      )}

      {tab === "account" && (
        <div className="ui-card p-6">
          <h2 className="ui-card-title">Manage Account</h2>
          <div className="ui-form mt-5 max-w-2xl">
            <div className="ui-field">
              <label className="ui-label" htmlFor="account-email">
                Email
              </label>
              <input
                id="account-email"
                type="email"
                defaultValue={profile.email}
                className="ui-input"
              />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="account-password">
                New Password
              </label>
              <input
                id="account-password"
                type="password"
                placeholder="Enter new password"
                className="ui-input"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
