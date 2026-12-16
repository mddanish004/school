import { Suspense } from "react";
import { connection } from "next/server";
import { getTimetableData } from "@/lib/data";
import TimetableClient from "./TimetableClient";

async function TimetableData() {
  await connection();
  const data = await getTimetableData();
  return (
    <TimetableClient
      settings={data.settings}
      slots={data.slots}
      classLevels={data.classLevels}
      teachers={data.teachers}
      subjects={data.subjects}
    />
  );
}

export default function TimetablePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <TimetableData />
    </Suspense>
  );
}
