import { NextResponse } from "next/server";
import { updateBookingStatus, type BookingStatus } from "@/lib/admin";
import { getCurrentSessionUser } from "@/lib/session";
import { isDatabaseConfigError } from "@/lib/db";

function isBookingStatus(value: string): value is BookingStatus {
  return (
    value === "pending" ||
    value === "approved" ||
    value === "rejected" ||
    value === "active" ||
    value === "completed" ||
    value === "cancelled"
  );
}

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
    const bookingId = typeof body.bookingId === "string" ? body.bookingId : "";
    const status = typeof body.status === "string" ? body.status : "";

    if (!bookingId || !isBookingStatus(status)) {
      return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
    }

    await updateBookingStatus({ bookingId, status }, sessionUser.id);
    return NextResponse.json({ message: "Booking status updated." });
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
    return NextResponse.json({ message: "Failed to update booking status." }, { status: 500 });
  }
}

