import { redirect } from "next/navigation";
import { getCurrentUser, requireAdmin } from "@/lib/supabase/auth";
import { AdminPanel } from "@/components/admin/admin-panel";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  try {
    await requireAdmin();
  } catch {
    redirect("/");
  }

  return <AdminPanel email={user.email ?? ""} />;
}
