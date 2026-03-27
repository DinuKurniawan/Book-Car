import { NextResponse } from "next/server";
import { createSession, loginUser } from "@/lib/auth";
import { isDatabaseConfigError } from "@/lib/db";

export async function POST(request: Request) {
  const body = await request.json();
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email.trim() || !password.trim()) {
    return NextResponse.json(
      { message: "Invalid payload. email and password are required." },
      { status: 400 },
    );
  }

  try {
    const { user } = await loginUser({ email, password });
    const { token, maxAge } = await createSession(user.id);

    const response = NextResponse.json({ user });
    response.cookies.set("session_token", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge,
      path: "/",
    });

    return response;
  } catch (error) {
    if (isDatabaseConfigError(error)) {
      return NextResponse.json(
        { message: "Konfigurasi database belum diset. Isi DATABASE_URL di .env.local." },
        { status: 500 },
      );
    }

    if (error instanceof Error) {
      if (error.message === "Invalid email or password") {
        return NextResponse.json({ message: error.message }, { status: 401 });
      }
      if (error.message === "Admin access only") {
        return NextResponse.json(
          { message: "Hanya akun admin yang dapat login ke dashboard." },
          { status: 403 },
        );
      }

      return NextResponse.json({ message: "Login failed." }, { status: 500 });
    }

    return NextResponse.json({ message: "Login failed." }, { status: 500 });
  }
}

