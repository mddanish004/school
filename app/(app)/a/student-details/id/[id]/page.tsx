import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { getStudentDetailData } from "@/lib/data";
import StudentDetailClient from "./StudentDetailClient";

async function StudentPageInner({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const data = await getStudentDetailData(id);
  if (!data) notFound();
  return (
    <StudentDetailClient
      settings={data.settings}
      student={data.student}
      financial={data.financial}
      ledger={data.ledger}
      payments={data.payments}
      attendance={data.attendance}
      slots={data.slots}
    />
  );
}

export default function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <StudentPageInner params={params} />
    </Suspense>
  );
}
