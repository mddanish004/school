import { Suspense } from "react";
import { connection } from "next/server";
import { getAttendanceData } from "@/lib/data";
import { todayISO } from "@/lib/format";
import AttendanceClient from "./AttendanceClient";

async function AttendancePageInner({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const sp = await searchParams;
  const pick = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] || "" : v || "";
  };
  const date = pick("date") || todayISO();
  const className = pick("class_name");
  const section = pick("section");
  const data = await getAttendanceData(date, className, section);
  return (
    <AttendanceClient
      key={`${date}|${className}|${section}`}
      settings={data.settings}
      roster={data.roster}
      classLevels={data.classLevels}
      date={data.date}
      className={data.className}
      section={data.section}
    />
  );
}

export default function AttendanceEntryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <AttendancePageInner searchParams={searchParams} />
    </Suspense>
  );
}
