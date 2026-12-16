import { Suspense } from "react";
import { connection } from "next/server";
import { getClassesData } from "@/lib/data";
import ClassesClient from "./ClassesClient";

async function ClassesData() {
  await connection();
  const data = await getClassesData();
  return (
    <ClassesClient
      settings={data.settings}
      classes={data.classes}
      students={data.students}
      teachers={data.teachers}
    />
  );
}

export default function ClassesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <ClassesData />
    </Suspense>
  );
}
