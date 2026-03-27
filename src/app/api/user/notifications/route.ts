import { NextResponse } from "next/server";

export async function PATCH(request: Request) {
  await request.json().catch(() => null);
  return NextResponse.json(
    { message: "Fitur user dinonaktifkan. Booking dilakukan via WhatsApp." },
    { status: 410 },
  );
}

