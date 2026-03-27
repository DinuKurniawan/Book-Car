import { NextResponse } from "next/server";

export async function POST(request: Request) {
  await request.json().catch(() => null);
  return NextResponse.json(
    { message: "Booking app dinonaktifkan. Silakan booking via WhatsApp." },
    { status: 410 },
  );
}

export async function PATCH(request: Request) {
  await request.json().catch(() => null);
  return NextResponse.json(
    { message: "Booking app dinonaktifkan. Silakan booking via WhatsApp." },
    { status: 410 },
  );
}

