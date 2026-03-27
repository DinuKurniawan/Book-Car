import { NextResponse } from "next/server";
import { updateUserModeration } from "@/lib/admin";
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
    const userId = typeof body.userId === "string" ? body.userId : "";
    const isVerified =
      typeof body.isVerified === "boolean" ? (body.isVerified as boolean) : undefined;
    const isSuspended =
      typeof body.isSuspended === "boolean" ? (body.isSuspended as boolean) : undefined;

    if (!userId || (isVerified === undefined && isSuspended === undefined)) {
      return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
    }

    await updateUserModeration({ userId, isVerified, isSuspended }, sessionUser.id);
    return NextResponse.json({ message: "User updated." });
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
    return NextResponse.json({ message: "Failed to update user." }, { status: 500 });
  }
}

