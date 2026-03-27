import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createCar, deleteCar, updateCarDetails, updateCarStatus, type CarStatus } from "@/lib/admin";
import { getCurrentSessionUser } from "@/lib/session";
import { isDatabaseConfigError } from "@/lib/db";

function isCarStatus(value: string): value is CarStatus {
  return value === "available" || value === "rented" || value === "service";
}

async function requireAdmin() {
  const sessionUser = await getCurrentSessionUser();
  if (!sessionUser) {
    return { error: NextResponse.json({ message: "Not authenticated." }, { status: 401 }) };
  }
  if (sessionUser.role !== "admin") {
    return { error: NextResponse.json({ message: "Forbidden." }, { status: 403 }) };
  }
  return { sessionUser };
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return auth.error;
    }

    const formData = await request.formData();
    const name = typeof formData.get("name") === "string" ? String(formData.get("name")).trim() : "";
    const brand =
      typeof formData.get("brand") === "string" ? String(formData.get("brand")).trim() : "";
    const category =
      typeof formData.get("category") === "string" ? String(formData.get("category")).trim() : "";
    const seats = Number(formData.get("seats"));
    const fuelType =
      typeof formData.get("fuelType") === "string" ? String(formData.get("fuelType")).trim() : "";
    const transmission =
      typeof formData.get("transmission") === "string"
        ? String(formData.get("transmission")).trim()
        : "";
    const pricePerDay = Number(formData.get("pricePerDay"));
    const image = formData.get("image");

    if (
      !name ||
      !brand ||
      !category ||
      Number.isNaN(seats) ||
      seats <= 0 ||
      !fuelType ||
      !transmission ||
      Number.isNaN(pricePerDay) ||
      pricePerDay <= 0 ||
      !(image instanceof File)
    ) {
      return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
    }

    const allowedTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
    if (!allowedTypes.has(image.type)) {
      return NextResponse.json(
        { message: "Format gambar harus PNG, JPG, atau WEBP." },
        { status: 400 },
      );
    }

    const bytes = await image.arrayBuffer();
    if (bytes.byteLength > 5 * 1024 * 1024) {
      return NextResponse.json({ message: "Ukuran gambar maksimal 5MB." }, { status: 400 });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "cars");
    await mkdir(uploadDir, { recursive: true });
    const extension =
      image.type === "image/png" ? "png" : image.type === "image/webp" ? "webp" : "jpg";
    const filename = `${Date.now()}-${randomBytes(6).toString("hex")}.${extension}`;
    const targetPath = path.join(uploadDir, filename);
    await writeFile(targetPath, Buffer.from(bytes));

    await createCar(
      {
        name,
        brand,
        category,
        seats,
        fuelType,
        transmission,
        imageUrl: `/uploads/cars/${filename}`,
        pricePerDay,
      },
      auth.sessionUser.id,
    );
    return NextResponse.json({ message: "Car created." }, { status: 201 });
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
    return NextResponse.json({ message: "Failed to create car." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return auth.error;
    }

    const body = await request.json();
    const carId = typeof body.carId === "string" ? body.carId : "";
    const status = typeof body.status === "string" ? body.status : "";
    const action = typeof body.action === "string" ? body.action : "status";

    if (!carId) {
      return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
    }

    if (action === "update") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const brand = typeof body.brand === "string" ? body.brand.trim() : "";
      const category = typeof body.category === "string" ? body.category.trim() : "";
      const seats = Number(body.seats);
      const fuelType = typeof body.fuelType === "string" ? body.fuelType.trim() : "";
      const transmission = typeof body.transmission === "string" ? body.transmission.trim() : "";
      const pricePerDay = Number(body.pricePerDay);
      if (
        !name ||
        !brand ||
        !category ||
        Number.isNaN(seats) ||
        seats <= 0 ||
        !fuelType ||
        !transmission ||
        Number.isNaN(pricePerDay) ||
        pricePerDay <= 0
      ) {
        return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
      }
      if (!isCarStatus(status)) {
        return NextResponse.json({ message: "Status mobil invalid." }, { status: 400 });
      }
      await updateCarDetails(
        {
          carId,
          name,
          brand,
          category,
          seats,
          fuelType,
          transmission,
          pricePerDay,
          status,
        },
        auth.sessionUser.id,
      );
      return NextResponse.json({ message: "Car updated." });
    }

    if (!isCarStatus(status)) {
      return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
    }
    await updateCarStatus({ carId, status }, auth.sessionUser.id);
    return NextResponse.json({ message: "Car status updated." });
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
    return NextResponse.json({ message: "Failed to update car status." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return auth.error;
    }

    const body = await request.json();
    const carId = typeof body.carId === "string" ? body.carId : "";
    if (!carId) {
      return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
    }

    await deleteCar({ carId }, auth.sessionUser.id);
    return NextResponse.json({ message: "Car deleted." });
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
    return NextResponse.json({ message: "Failed to delete car." }, { status: 500 });
  }
}

