import { NextResponse } from "next/server";
import { markNotificationRead } from "@/lib/admin";
import { getCurrentSessionUser } from "@/lib/session";
import { isDatabaseConfigError } from "@/lib/db";

export async function PATCH(request: Request) {
  try {
    const sessionUser = await getCurrentSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
    }
    if (sessionUser.role !== "admin") {
      return NextResponse.json({ message: "Forbidden." }, { status: 403 });
    }

    const body = await request.json();
    const notificationId =
      typeof body.notificationId === "string" ? body.notificationId : "";
    const isRead = typeof body.isRead === "boolean" ? body.isRead : null;

    if (!notificationId || isRead === null) {
      return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
    }

    await markNotificationRead({ notificationId, isRead }, sessionUser.id);
    return NextResponse.json({ message: "Notification updated." });
  } catch (error) {
    if (isDatabaseConfigError(error)) {
      return NextResponse.json(
        { message: "Konfigurasi database belum diset. Isi DATABASE_URL di .env.local." },
        { status: 500 },
      );
    }
    if (error instanceof Error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    return NextResponse.json({ message: "Failed to update notification." }, { status: 500 });
  }
}

