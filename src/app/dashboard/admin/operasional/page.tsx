import { redirect } from "next/navigation";
import AdminDashboardClient from "@/app/dashboard/admin-dashboard-client";
import DashboardShell from "@/app/dashboard/dashboard-shell";
import { getAdminOverview } from "@/lib/admin";
import {
  getDashboardLinks,
  renderDatabaseConfigWarning,
  requireDashboardUser,
} from "@/lib/dashboard-session";

export default async function DashboardAdminOperasionalPage() {
  const user = await requireDashboardUser();
  if (!user) {
    return renderDatabaseConfigWarning();
  }
  if (user.role !== "admin") {
    redirect("/dashboard");
  }

  const overview = await getAdminOverview();
  return (
    <DashboardShell
      user={{ name: user.name, email: user.email, role: user.role }}
      links={getDashboardLinks(user.role)}
    >
      <AdminDashboardClient initialOverview={overview} section="operasional" />
    </DashboardShell>
  );
}

