import { Suspense } from "react";
import { connection } from "next/server";
import { getFeeManagementData } from "@/lib/data";
import FeeManagementClient from "./FeeManagementClient";

async function FeePageInner({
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
  const data = await getFeeManagementData();
  return (
    <FeeManagementClient
      settings={data.settings}
      financials={data.financials}
      ledger={data.ledger}
      payments={data.payments}
      feeTypes={data.feeTypes}
      report={data.report}
      initialTab={pick("tab")}
      initialSub={pick("sub")}
    />
  );
}

export default function FeeManagementPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <FeePageInner searchParams={searchParams} />
    </Suspense>
  );
}
