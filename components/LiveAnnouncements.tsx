"use client";

import { useCallback } from "react";
import type { SealedLiveQuery } from "@neon/realtime/client";
import { useLiveQuery } from "@neon/realtime-react";
import type { LiveAnnouncement } from "@/lib/realtime/types";
import { dmy } from "@/lib/format";

export default function LiveAnnouncements({
  sealedQuery,
  initialData,
}: {
  sealedQuery: SealedLiveQuery<LiveAnnouncement>;
  initialData: LiveAnnouncement[];
}) {
  const refreshQuery = useCallback(async () => {
    const res = await fetch("/api/realtime/announcements");
    if (res.status === 401) {
      window.location.assign("/users/sign_in");
      throw new Error("Signed out");
    }
    if (!res.ok) throw new Error("Could not renew live query");
    return (await res.json()) as SealedLiveQuery<LiveAnnouncement>;
  }, []);

  const { data, status, error } = useLiveQuery(sealedQuery, {
    refreshQuery,
    initialData,
  });
  const rows = data ?? initialData;

  return (
    <section className="ui-card">
      <div className="ui-card-head">
        <div>
          <h2 className="ui-card-title">
            <i className="fa-solid fa-bullhorn text-slate-400" /> Live Announcements
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Updates live as announcements are posted
          </p>
        </div>
        <span className="ui-chip is-plain">
          {status === "live" ? "Live" : status === "error" ? "Offline" : "Connecting"}
        </span>
      </div>
      <div className="ui-card-body">
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error.message}
          </p>
        )}
        {rows.length === 0 ? (
          <p className="text-sm text-slate-500">No announcements yet.</p>
        ) : (
          <ul className="space-y-3">
            {rows.map((a) => (
              <li key={a.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{a.title}</span>
                  <span className="text-xs text-slate-500">
                    {[dmy(a.date), a.audience].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">{a.message}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
