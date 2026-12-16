import { Suspense } from "react";
import { connection } from "next/server";
import { getSettings } from "@/lib/data";
import SettingsClient from "./SettingsClient";

async function SettingsData() {
  await connection();
  const settings = await getSettings();
  return <SettingsClient settings={settings} />;
}

export default function SchoolSettingsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <SettingsData />
    </Suspense>
  );
}
