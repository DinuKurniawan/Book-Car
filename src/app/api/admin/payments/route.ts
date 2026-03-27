import { NextResponse } from "next/server";
import { updatePaymentStatus, type PaymentStatus } from "@/lib/admin";
import { getCurrentSessionUser } from "@/lib/session";
import { isDatabaseConfigError } from "@/lib/db";

function isPaymentStatus(value: string): value is PaymentStatus {
  return (
    value === "pending" ||
    value === "confirmed" ||
    value === "refunded" ||
    value === "failed"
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
    const paymentId = typeof body.paymentId === "string" ? body.paymentId : "";
    const status = typeof body.status === "string" ? body.status : "";

    if (!paymentId || !isPaymentStatus(status)) {
      return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
    }

    await updatePaymentStatus({ paymentId, status }, sessionUser.id);
    return NextResponse.json({ message: "Payment updated." });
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
    return NextResponse.json({ message: "Failed to update payment." }, { status: 500 });
  }
}

