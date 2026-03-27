import { getAdminOverview } from "@/lib/admin";
import AdminDashboardClient from "./admin-dashboard-client";
import DashboardShell from "./dashboard-shell";
import {
  getDashboardLinks,
  renderDatabaseConfigWarning,
  requireDashboardUser,
} from "@/lib/dashboard-session";

export default async function DashboardPage() {
  const user = await requireDashboardUser();
  if (!user) {
    return renderDatabaseConfigWarning();
  }

  const adminOverview = await getAdminOverview();
  return (
    <DashboardShell
      user={{ name: user.name, email: user.email, role: user.role }}
      links={getDashboardLinks(user.role)}
    >
      <AdminDashboardClient initialOverview={adminOverview} section="summary" />
    </DashboardShell>
  );
}

