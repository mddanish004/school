import { Suspense } from "react";
import { connection } from "next/server";
import { getProfile } from "@/lib/data";
import ProfileClient from "./ProfileClient";

async function ProfileData() {
  await connection();
  const profile = await getProfile();
  return <ProfileClient profile={profile} />;
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <ProfileData />
    </Suspense>
  );
}
