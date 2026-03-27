import { NextResponse } from "next/server";
import { isDatabaseConfigError } from "@/lib/db";

export async function POST(request: Request) {
  try {
    await request.json();
    return NextResponse.json(
      { message: "Pendaftaran akun user dinonaktifkan. Booking dilakukan via WhatsApp." },
      { status: 403 },
    );
  } catch (error) {
    if (isDatabaseConfigError(error)) {
      return NextResponse.json(
        { message: "Konfigurasi database belum diset. Isi DATABASE_URL di .env.local." },
        { status: 500 },
      );
    }

    if (error instanceof Error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }

    return NextResponse.json({ message: "Register disabled." }, { status: 500 });
  }
}

