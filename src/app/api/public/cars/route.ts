import { NextResponse } from "next/server";
import { ensureAdminSchema, getPool, isDatabaseConfigError } from "@/lib/db";

export async function GET() {
  try {
    await ensureAdminSchema();
    const result = await getPool().query<{
      id: string;
      name: string;
      category: string;
      brand: string;
      seats: number;
      fuel_type: string;
      transmission: string;
      price_per_day: string;
      image_url: string;
      status: "available" | "rented" | "service";
    }>(
      `
        SELECT id, name, category, brand, seats, fuel_type, transmission, price_per_day, image_url, status
        FROM cars
        WHERE status = 'available'
        ORDER BY created_at DESC
      `,
    );

    const cars = result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      brand: row.brand,
      category: row.category,
      imageUrl: row.image_url,
      seats: Number(row.seats),
      pricePerDay: Number(row.price_per_day),
      transmission: row.transmission,
      fuelType: row.fuel_type,
      status: row.status,
    }));

    return NextResponse.json({ cars });
  } catch (error) {
    if (isDatabaseConfigError(error)) {
      return NextResponse.json(
        { message: "Konfigurasi database belum siap. Isi DATABASE_URL di .env.local." },
        { status: 500 },
      );
    }
    return NextResponse.json({ message: "Gagal mengambil data armada." }, { status: 500 });
  }
}

