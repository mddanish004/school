import { Suspense } from "react";
import { connection } from "next/server";
import { getStudentDirectoryData, getClasses } from "@/lib/data";
import StudentDirectoryClient from "./StudentDirectoryClient";

async function DirectoryData() {
  await connection();
  const [data, classes] = await Promise.all([
    getStudentDirectoryData(),
    getClasses(),
  ]);
  const existingLevels: string[] = [];
  for (const c of classes) {
    if (!existingLevels.includes(c.class_level)) existingLevels.push(c.class_level);
  }
  return (
    <StudentDirectoryClient
      settings={data.settings}
      students={data.financials}
      attendancePct={data.attendancePct}
      classLevels={existingLevels}
    />
  );
}

export default function StudentDirectoryPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <DirectoryData />
    </Suspense>
  );
}
