import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/auth";
import { isDatabaseConfigError } from "@/lib/db";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  if (token) {
    try {
      await deleteSession(token);
    } catch (error) {
      if (isDatabaseConfigError(error)) {
        return NextResponse.json(
          { message: "Konfigurasi database belum diset. Isi DATABASE_URL di .env.local." },
          { status: 500 },
        );
      }

      return NextResponse.json({ message: "Logout failed." }, { status: 500 });
    }
  }

  const response = NextResponse.json({ message: "Logged out." });
  response.cookies.set("session_token", "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
    path: "/",
  });

  return response;
}

