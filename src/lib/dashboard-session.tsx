import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isDatabaseConfigError } from "@/lib/db";

export async function requireDashboardUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  if (!token) {
    redirect("/login");
  }

  try {
    const user = await getSessionUser(token);
    if (!user) {
      redirect("/login");
    }
    if (user.role !== "admin") {
      redirect("/");
    }
    return user;
  } catch (error) {
    if (isDatabaseConfigError(error)) {
      return null;
    }
    redirect("/login");
  }
}

export function renderDatabaseConfigWarning() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 px-6 py-16 text-white">
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-300/30 bg-amber-300/10 p-8">
        <h1 className="text-2xl font-bold text-amber-100">Konfigurasi Database Belum Siap</h1>
        <p className="mt-3 text-amber-50">
          Isi <code>DATABASE_URL</code> di file <code>.env.local</code>, lalu restart server.
        </p>
      </div>
    </main>
  );
}

export function getDashboardLinks(role: "admin" | "user") {
  if (role !== "admin") {
    return [];
  }
  return [
    { href: "/dashboard", label: "Ringkasan" },
    { href: "/dashboard/admin/armada", label: "Armada" },
    { href: "/dashboard/admin/operasional", label: "Operasional" },
    { href: "/dashboard/admin/notifikasi", label: "Notifikasi" },
    { href: "/dashboard/admin/setting", label: "Setting" },
    { href: "/dashboard/admin/audit", label: "Audit Log" },
  ];
}

