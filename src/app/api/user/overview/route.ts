import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { message: "Fitur user dinonaktifkan. Booking dilakukan via WhatsApp." },
    { status: 410 },
  );
}

