import { redirect } from "next/navigation";
import UserDashboardClient from "@/app/dashboard/user-dashboard-client";
import DashboardShell from "@/app/dashboard/dashboard-shell";
import { getUserOverview } from "@/lib/user-dashboard";
import {
  getDashboardLinks,
  renderDatabaseConfigWarning,
  requireDashboardUser,
} from "@/lib/dashboard-session";

export default async function DashboardUserBookingAktifPage() {
  const user = await requireDashboardUser();
  if (!user) {
    return renderDatabaseConfigWarning();
  }
  if (user.role !== "user") {
    redirect("/dashboard");
  }

  const overview = await getUserOverview(user.id);
  return (
    <DashboardShell
      user={{ name: user.name, email: user.email, role: user.role }}
      links={getDashboardLinks(user.role)}
    >
      <UserDashboardClient initialOverview={overview} section="booking-aktif" />
    </DashboardShell>
  );
}

