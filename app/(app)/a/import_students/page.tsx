import { Suspense } from "react";
import { connection } from "next/server";
import { getImportContext } from "@/lib/data";
import ImportClient from "./ImportClient";

async function ImportData() {
  await connection();
  const data = await getImportContext();
  return (
    <ImportClient
      settings={data.settings}
      classKeys={data.classKeys}
      existingAdmissions={data.existingAdmissions}
    />
  );
}

export default function ImportStudentsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <ImportData />
    </Suspense>
  );
}
