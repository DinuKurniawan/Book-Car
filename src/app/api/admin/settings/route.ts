import { NextResponse } from "next/server";
import { getCurrentSessionUser } from "@/lib/session";
import { isDatabaseConfigError } from "@/lib/db";
import {
  getAdminSettings,
  updateAdminPassword,
  updateAdminProfile,
} from "@/lib/admin";

function unauthorized() {
  return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
}

function forbidden() {
  return NextResponse.json({ message: "Forbidden." }, { status: 403 });
}

export async function GET() {
  try {
    const sessionUser = await getCurrentSessionUser();
    if (!sessionUser) {
      return unauthorized();
    }
    if (sessionUser.role !== "admin") {
      return forbidden();
    }

    const settings = await getAdminSettings(sessionUser.id);
    return NextResponse.json({ settings });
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
    return NextResponse.json({ message: "Failed to get admin settings." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const sessionUser = await getCurrentSessionUser();
    if (!sessionUser) {
      return unauthorized();
    }
    if (sessionUser.role !== "admin") {
      return forbidden();
    }

    const body = (await request.json()) as {
      action?: string;
      name?: string;
      email?: string;
      phone?: string;
      currentPassword?: string;
      newPassword?: string;
      confirmNewPassword?: string;
    };

    if (body.action === "profile") {
      const name = typeof body.name === "string" ? body.name : "";
      const email = typeof body.email === "string" ? body.email : "";
      const phone = typeof body.phone === "string" ? body.phone : "";
      await updateAdminProfile({
        adminUserId: sessionUser.id,
        name,
        email,
        phone,
      });
      return NextResponse.json({ message: "Profil admin diperbarui." });
    }

    if (body.action === "password") {
      const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
      const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
      const confirmNewPassword =
        typeof body.confirmNewPassword === "string" ? body.confirmNewPassword : "";
      if (!currentPassword || !newPassword || !confirmNewPassword) {
        return NextResponse.json({ message: "Semua field password wajib diisi." }, { status: 400 });
      }
      if (newPassword !== confirmNewPassword) {
        return NextResponse.json(
          { message: "Konfirmasi password baru tidak cocok." },
          { status: 400 },
        );
      }
      await updateAdminPassword({
        adminUserId: sessionUser.id,
        currentPassword,
        newPassword,
      });
      return NextResponse.json({ message: "Password admin berhasil diperbarui." });
    }

    return NextResponse.json({ message: "Aksi tidak valid." }, { status: 400 });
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
    return NextResponse.json({ message: "Failed to update admin settings." }, { status: 500 });
  }
}

