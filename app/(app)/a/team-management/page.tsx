import { Suspense } from "react";
import { connection } from "next/server";
import { getTeamData } from "@/lib/data";
import TeamManagementClient from "./TeamManagementClient";

async function TeamData() {
  await connection();
  const data = await getTeamData();
  return (
    <TeamManagementClient
      settings={data.settings}
      staff={data.staff}
      payments={data.payments}
      staffAttendance={data.staffAttendance}
    />
  );
}

export default function TeamManagementPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <TeamData />
    </Suspense>
  );
}
