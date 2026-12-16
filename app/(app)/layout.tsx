import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import AppShell from "@/components/AppShell";
import RealtimeRoot from "@/components/RealtimeRoot";

// The app shell highlights navigation using the current path at request time.
export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { data } = await auth.getSession();
  const user = data?.user;
  if (!user) redirect("/users/sign_in");

  return (
    <RealtimeRoot>
      <AppShell
        user={{
          name: user.name || user.email || "User",
          email: user.email || "",
        }}
      >
        {children}
      </AppShell>
    </RealtimeRoot>
  );
}
