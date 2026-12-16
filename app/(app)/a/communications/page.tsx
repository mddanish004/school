import { Suspense } from "react";
import { connection } from "next/server";
import { getCommunicationsData } from "@/lib/data";
import CommunicationsClient from "./CommunicationsClient";

async function CommunicationsData() {
  await connection();
  const data = await getCommunicationsData();
  return (
    <CommunicationsClient
      settings={data.settings}
      parents={data.parents}
      announcements={data.announcements}
    />
  );
}

export default function CommunicationsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <CommunicationsData />
    </Suspense>
  );
}
