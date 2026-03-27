import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isDatabaseConfigError } from "@/lib/db";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  if (!token) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }

  let user = null;
  try {
    user = await getSessionUser(token);
  } catch (error) {
    if (isDatabaseConfigError(error)) {
      return NextResponse.json(
        { message: "Konfigurasi database belum diset. Isi DATABASE_URL di .env.local." },
        { status: 500 },
      );
    }

    return NextResponse.json({ message: "Failed to read session." }, { status: 500 });
  }

  if (!user) {
    return NextResponse.json({ message: "Session invalid." }, { status: 401 });
  }

  return NextResponse.json({ user });
}

