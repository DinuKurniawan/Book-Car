import { NextResponse } from "next/server";
import {
  createMaintenanceTask,
  updateMaintenanceStatus,
  type MaintenanceStatus,
} from "@/lib/admin";
import { getCurrentSessionUser } from "@/lib/session";
import { isDatabaseConfigError } from "@/lib/db";

function isMaintenanceStatus(value: string): value is MaintenanceStatus {
  return value === "pending" || value === "in_progress" || value === "done";
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getCurrentSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
    }
    if (sessionUser.role !== "admin") {
      return NextResponse.json({ message: "Forbidden." }, { status: 403 });
    }

    const body = await request.json();
    const carId = typeof body.carId === "string" ? body.carId : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const dueDate = typeof body.dueDate === "string" ? body.dueDate : "";

    if (!carId || !title || !dueDate) {
      return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
    }

    await createMaintenanceTask({ carId, title, dueDate }, sessionUser.id);
    return NextResponse.json({ message: "Maintenance task created." }, { status: 201 });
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
    return NextResponse.json({ message: "Failed to create maintenance task." }, { status: 500 });
  }
}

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
    const taskId = typeof body.taskId === "string" ? body.taskId : "";
    const status = typeof body.status === "string" ? body.status : "";

    if (!taskId || !isMaintenanceStatus(status)) {
      return NextResponse.json({ message: "Payload invalid." }, { status: 400 });
    }

    await updateMaintenanceStatus({ taskId, status }, sessionUser.id);
    return NextResponse.json({ message: "Maintenance task updated." });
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
    return NextResponse.json({ message: "Failed to update maintenance task." }, { status: 500 });
  }
}

