import { NextResponse } from "next/server";
import { getAdminOverview } from "@/lib/admin";
import { getCurrentSessionUser } from "@/lib/session";
import { isDatabaseConfigError } from "@/lib/db";

export async function GET() {
  try {
    const sessionUser = await getCurrentSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
    }
    if (sessionUser.role !== "admin") {
      return NextResponse.json({ message: "Forbidden." }, { status: 403 });
    }

    const overview = await getAdminOverview();
    return NextResponse.json({ overview });
  } catch (error) {
    if (isDatabaseConfigError(error)) {
      return NextResponse.json(
        { message: "Konfigurasi database belum diset. Isi DATABASE_URL di .env.local." },
        { status: 500 },
      );
    }
    return NextResponse.json({ message: "Failed to fetch admin overview." }, { status: 500 });
  }
}

