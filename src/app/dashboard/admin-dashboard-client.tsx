"use client";

import Image from "next/image";
import { FormEvent, useEffect, useRef, useState } from "react";

type CarStatus = "available" | "rented" | "service";
type BookingStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "active"
  | "completed"
  | "cancelled";
type PaymentStatus = "pending" | "confirmed" | "refunded" | "failed";
type MaintenanceStatus = "pending" | "in_progress" | "done";

type AdminOverview = {
  stats: {
    totalCars: number;
    availableCars: number;
    activeBookings: number;
    pendingBookings: number;
    totalUsers: number;
    suspendedUsers: number;
    pendingPayments: number;
    monthlyRevenue: number;
    utilizationRate: number;
    overdueMaintenance: number;
    averageBookingValue: number;
  };
  cars: Array<{
    id: string;
    name: string;
    brand: string;
    category: string;
    seats: number;
    fuelType: string;
    transmission: string;
    pricePerDay: number;
    imageUrl: string;
    status: CarStatus;
    createdAt: string;
  }>;
  bookings: Array<{
    id: string;
    userId: string;
    carId: string;
    userName: string;
    carName: string;
    pickupAt: string;
    returnAt: string;
    status: BookingStatus;
    totalPrice: number;
    createdAt: string;
  }>;
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: "admin" | "user";
    isVerified: boolean;
    isSuspended: boolean;
    createdAt: string;
  }>;
  payments: Array<{
    id: string;
    bookingId: string;
    amount: number;
    method: string;
    invoiceNo: string;
    status: PaymentStatus;
    createdAt: string;
    updatedAt: string;
  }>;
  maintenance: Array<{
    id: string;
    carId: string;
    carName: string;
    title: string;
    dueDate: string;
    status: MaintenanceStatus;
    createdAt: string;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    type: "booking" | "payment" | "fleet" | "system";
    isRead: boolean;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    adminUserId: string;
    action: string;
    entityType: string;
    entityId: string;
    details: Record<string, unknown>;
    createdAt: string;
  }>;
};

type Props = {
  initialOverview: AdminOverview;
  section?:
    | "summary"
    | "armada"
    | "booking"
    | "user"
    | "pembayaran"
    | "operasional"
    | "notifikasi"
    | "audit";
};

async function parseResponse(response: Response) {
  const payload = (await response.json()) as { message?: string };
  if (!response.ok) {
    throw new Error(payload.message ?? "Request gagal.");
  }
}

export default function AdminDashboardClient({ initialOverview, section = "summary" }: Props) {
  const [overview, setOverview] = useState(initialOverview);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [carDraft, setCarDraft] = useState({
    name: "",
    brand: "",
    category: "",
    seats: "4",
    fuelType: "Bensin",
    transmission: "Automatic",
    pricePerDay: "",
  });
  const [carImageFile, setCarImageFile] = useState<File | null>(null);
  const [carImagePreview, setCarImagePreview] = useState("");
  const carImageInputRef = useRef<HTMLInputElement | null>(null);
  const [editingCarId, setEditingCarId] = useState("");
  const [carEditDraft, setCarEditDraft] = useState<{
    name: string;
    brand: string;
    category: string;
    seats: string;
    fuelType: string;
    transmission: string;
    pricePerDay: string;
    status: CarStatus;
  }>({
    name: "",
    brand: "",
    category: "",
    seats: "4",
    fuelType: "Bensin",
    transmission: "Automatic",
    pricePerDay: "",
    status: "available",
  });
  const [maintenanceDraft, setMaintenanceDraft] = useState({
    carId: "",
    title: "",
    dueDate: "",
  });

  async function reloadOverview() {
    const response = await fetch("/api/admin/overview", { cache: "no-store" });
    const payload = (await response.json()) as { overview?: AdminOverview; message?: string };
    if (!response.ok || !payload.overview) {
      throw new Error(payload.message ?? "Gagal memuat data admin.");
    }
    setOverview(payload.overview);
  }

  async function runAction(action: () => Promise<void>) {
    setIsLoading(true);
    setError("");
    try {
      await action();
      await reloadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCreateCar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !carDraft.name.trim() ||
      !carDraft.brand.trim() ||
      !carDraft.category.trim() ||
      !carDraft.seats ||
      !carDraft.fuelType.trim() ||
      !carDraft.transmission.trim() ||
      !carDraft.pricePerDay ||
      !carImageFile
    ) {
      setError("Lengkapi data mobil dan upload gambar sebelum menyimpan.");
      return;
    }
    await runAction(async () => {
      const formData = new FormData();
      formData.append("name", carDraft.name.trim());
      formData.append("brand", carDraft.brand.trim());
      formData.append("category", carDraft.category.trim());
      formData.append("seats", carDraft.seats);
      formData.append("fuelType", carDraft.fuelType.trim());
      formData.append("transmission", carDraft.transmission.trim());
      formData.append("pricePerDay", carDraft.pricePerDay);
      formData.append("image", carImageFile);

      const response = await fetch("/api/admin/cars", {
        method: "POST",
        body: formData,
      });
      await parseResponse(response);
      setCarDraft({
        name: "",
        brand: "",
        category: "",
        seats: "4",
        fuelType: "Bensin",
        transmission: "Automatic",
        pricePerDay: "",
      });
      setCarImageFile(null);
      if (carImageInputRef.current) {
        carImageInputRef.current.value = "";
      }
    });
  }

  async function handleCreateMaintenance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!maintenanceDraft.carId || !maintenanceDraft.title.trim() || !maintenanceDraft.dueDate) {
      setError("Lengkapi data maintenance sebelum menyimpan.");
      return;
    }
    await runAction(async () => {
      const response = await fetch("/api/admin/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(maintenanceDraft),
      });
      await parseResponse(response);
      setMaintenanceDraft({ carId: "", title: "", dueDate: "" });
    });
  }

  function startEditCar(car: AdminOverview["cars"][number]) {
    setEditingCarId(car.id);
    setCarEditDraft({
      name: car.name,
      brand: car.brand,
      category: car.category,
      seats: String(car.seats),
      fuelType: car.fuelType,
      transmission: car.transmission,
      pricePerDay: String(car.pricePerDay),
      status: car.status,
    });
  }

  useEffect(() => {
    if (!carImageFile) {
      setCarImagePreview("");
      return;
    }

    const objectUrl = URL.createObjectURL(carImageFile);
    setCarImagePreview(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [carImageFile]);

  const showSummary = section === "summary";
  const showArmada = section === "armada";
  const showBooking = section === "booking";
  const showUser = section === "user";
  const showPembayaran = section === "pembayaran";
  const showOperasional = section === "operasional";
  const showNotifikasi = section === "notifikasi";
  const showAudit = section === "audit";

  return (
    <div className="space-y-8">
      {error ? (
        <p className="rounded-2xl border border-rose-300/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-100 shadow-[0_0_20px_rgba(251,113,133,0.14)]">
          {error}
        </p>
      ) : null}

      {showSummary ? (
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-violet-300/30 bg-gradient-to-br from-violet-400/25 to-violet-400/5 p-5 shadow-[0_12px_30px_rgba(139,92,246,0.16)]">
          <p className="text-sm text-violet-100/80">Total Armada</p>
          <p className="mt-2 text-2xl font-bold">{overview.stats.totalCars}</p>
          <p className="mt-1 text-xs text-violet-100/70">Tersedia: {overview.stats.availableCars}</p>
        </article>
        <article className="rounded-2xl border border-indigo-300/30 bg-gradient-to-br from-indigo-400/25 to-indigo-400/5 p-5 shadow-[0_12px_30px_rgba(99,102,241,0.16)]">
          <p className="text-sm text-indigo-100/80">Booking Aktif</p>
          <p className="mt-2 text-2xl font-bold">{overview.stats.activeBookings}</p>
          <p className="mt-1 text-xs text-indigo-100/70">Menunggu: {overview.stats.pendingBookings}</p>
        </article>
        <article className="rounded-2xl border border-cyan-300/30 bg-gradient-to-br from-cyan-400/25 to-cyan-400/5 p-5 shadow-[0_12px_30px_rgba(34,211,238,0.16)]">
          <p className="text-sm text-cyan-100/80">Total Pengguna</p>
          <p className="mt-2 text-2xl font-bold">{overview.stats.totalUsers}</p>
          <p className="mt-1 text-xs text-cyan-100/70">Ditangguhkan: {overview.stats.suspendedUsers}</p>
        </article>
        <article className="rounded-2xl border border-emerald-300/30 bg-gradient-to-br from-emerald-400/25 to-emerald-400/5 p-5 shadow-[0_12px_30px_rgba(16,185,129,0.16)]">
          <p className="text-sm text-emerald-100/80">Pendapatan Bulan Ini</p>
          <p className="mt-2 text-2xl font-bold">
            Rp {overview.stats.monthlyRevenue.toLocaleString("id-ID")}
          </p>
          <p className="mt-1 text-xs text-emerald-100/70">
            Pembayaran menunggu: {overview.stats.pendingPayments}
          </p>
        </article>
      </section>
      ) : null}

      {showSummary ? (
      <section className="grid gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-fuchsia-300/30 bg-fuchsia-400/10 p-5">
          <p className="text-sm text-fuchsia-100/80">Utilisasi Armada</p>
          <p className="mt-2 text-2xl font-bold">
            {overview.stats.utilizationRate.toFixed(1)}%
          </p>
        </article>
        <article className="rounded-2xl border border-amber-300/30 bg-amber-400/10 p-5">
          <p className="text-sm text-amber-100/80">Maintenance Terlambat</p>
          <p className="mt-2 text-2xl font-bold">{overview.stats.overdueMaintenance}</p>
        </article>
        <article className="rounded-2xl border border-teal-300/30 bg-teal-400/10 p-5">
          <p className="text-sm text-teal-100/80">Rata-rata Nilai Booking</p>
          <p className="mt-2 text-2xl font-bold">
            Rp {overview.stats.averageBookingValue.toLocaleString("id-ID")}
          </p>
        </article>
      </section>
      ) : null}

      {showSummary ? (
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5">
          <h3 className="text-base font-semibold">Grafik Status Booking</h3>
          <div className="mt-4 space-y-3">
            {[
              { label: "Aktif", value: overview.stats.activeBookings, color: "bg-cyan-400" },
              { label: "Menunggu", value: overview.stats.pendingBookings, color: "bg-amber-400" },
              {
                label: "Selesai/Tutup",
                value:
                  overview.bookings.filter((booking) =>
                    ["completed", "cancelled", "rejected"].includes(booking.status),
                  ).length,
                color: "bg-emerald-400",
              },
            ].map((item) => {
              const maxValue = Math.max(1, overview.bookings.length, overview.stats.activeBookings);
              const width = Math.min(100, (item.value / maxValue) * 100);
              return (
                <div key={item.label}>
                  <div className="mb-1 flex items-center justify-between text-xs text-zinc-300">
                    <span>{item.label}</span>
                    <span>{item.value}</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-800">
                    <div className={`h-2 rounded-full ${item.color}`} style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5">
          <h3 className="text-base font-semibold">Grafik Ketersediaan Armada</h3>
          <div className="mt-4 space-y-3">
            {[
              { label: "Tersedia", value: overview.stats.availableCars, color: "bg-emerald-400" },
              {
                label: "Tidak Tersedia",
                value: Math.max(0, overview.stats.totalCars - overview.stats.availableCars),
                color: "bg-rose-400",
              },
            ].map((item) => {
              const maxValue = Math.max(1, overview.stats.totalCars);
              const width = Math.min(100, (item.value / maxValue) * 100);
              return (
                <div key={item.label}>
                  <div className="mb-1 flex items-center justify-between text-xs text-zinc-300">
                    <span>{item.label}</span>
                    <span>{item.value}</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-800">
                    <div className={`h-2 rounded-full ${item.color}`} style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>
      ) : null}

      {showArmada || showBooking ? (
      <section className="grid gap-6">
        {showArmada ? (
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Manajemen Armada</h2>
          <form onSubmit={handleCreateCar} className="mt-4 grid gap-3">
            <input
              value={carDraft.name}
              onChange={(event) => setCarDraft((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="Nama mobil"
              className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={carDraft.brand}
                onChange={(event) => setCarDraft((prev) => ({ ...prev, brand: event.target.value }))}
                placeholder="Merek"
                className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
              />
              <input
                value={carDraft.category}
                onChange={(event) =>
                  setCarDraft((prev) => ({ ...prev, category: event.target.value }))
                }
                placeholder="Kategori"
                className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={carDraft.seats}
                onChange={(event) => setCarDraft((prev) => ({ ...prev, seats: event.target.value }))}
                className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
              >
                <option value="2">2 Kursi</option>
                <option value="4">4 Kursi</option>
                <option value="5">5 Kursi</option>
                <option value="6">6 Kursi</option>
                <option value="7">7 Kursi</option>
                <option value="8">8 Kursi</option>
              </select>
              <select
                value={carDraft.transmission}
                onChange={(event) =>
                  setCarDraft((prev) => ({ ...prev, transmission: event.target.value }))
                }
                className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
              >
                <option value="Automatic">Automatic</option>
                <option value="Manual">Manual</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={carDraft.fuelType}
                onChange={(event) => setCarDraft((prev) => ({ ...prev, fuelType: event.target.value }))}
                className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
              >
                <option value="Bensin">Bensin</option>
                <option value="Solar">Solar</option>
                <option value="Listrik">Listrik</option>
                <option value="Hybrid">Hybrid</option>
              </select>
              <input
                type="number"
                min={1}
                value={carDraft.pricePerDay}
                onChange={(event) =>
                  setCarDraft((prev) => ({ ...prev, pricePerDay: event.target.value }))
                }
                placeholder="Harga per hari"
                className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
              />
            </div>
            <div>
              <input
                ref={carImageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => setCarImageFile(event.target.files?.[0] ?? null)}
                className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-400/20 file:px-3 file:py-1 file:text-cyan-100"
              />
            </div>
            {carImagePreview ? (
              <div className="overflow-hidden rounded-xl border border-cyan-300/30 bg-zinc-950/70 p-2">
                <Image
                  src={carImagePreview}
                  alt="Preview gambar mobil"
                  width={640}
                  height={320}
                  unoptimized
                  className="h-40 w-full rounded-lg object-cover"
                />
              </div>
            ) : null}
            <button
              disabled={isLoading}
              className="rounded-full bg-violet-400 px-4 py-2 font-semibold text-zinc-950 disabled:opacity-60"
              type="submit"
            >
              Tambah Mobil
            </button>
          </form>

          <div className="mt-6 space-y-3">
            {overview.cars.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400">
                Belum ada data armada.
              </p>
            ) : null}
            {overview.cars.map((car) => (
              <div key={car.id} className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="overflow-hidden rounded-lg border border-white/10 bg-zinc-900/70 p-1">
                      {car.imageUrl ? (
                        <Image
                          src={car.imageUrl}
                          alt={`Foto ${car.name}`}
                          width={100}
                          height={64}
                          className="h-14 w-24 rounded object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-24 items-center justify-center rounded bg-zinc-800 text-[10px] text-zinc-400">
                          No image
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium leading-tight">{car.name}</p>
                      <p className="mt-1 break-words text-xs leading-relaxed text-zinc-400">
                        {car.brand} · {car.category} · {car.seats} kursi · {car.transmission} ·{" "}
                        {car.fuelType} · Rp {car.pricePerDay.toLocaleString("id-ID")}
                      </p>
                    </div>
                  </div>
                  <div className="flex w-full flex-wrap gap-2 lg:w-auto lg:min-w-0">
                    <select
                      defaultValue={car.status}
                      disabled={isLoading || editingCarId === car.id}
                      onChange={(event) =>
                        runAction(async () => {
                          const response = await fetch("/api/admin/cars", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ carId: car.id, status: event.target.value }),
                          });
                          await parseResponse(response);
                        })
                      }
                      className="h-9 min-w-[150px] flex-1 rounded-lg border border-white/20 bg-zinc-900 px-2 py-1 text-sm lg:flex-none"
                    >
                      <option value="available">Tersedia</option>
                      <option value="rented">Disewa</option>
                      <option value="service">Servis</option>
                    </select>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => startEditCar(car)}
                      className="h-9 min-w-[90px] flex-1 rounded-full border border-cyan-300/40 px-3 py-1 text-xs text-cyan-200 disabled:opacity-50 lg:flex-none"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() =>
                        (() => {
                          const confirmed = window.confirm(`Hapus armada ${car.name}?`);
                          if (!confirmed) {
                            return;
                          }
                          void runAction(async () => {
                            const response = await fetch("/api/admin/cars", {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ carId: car.id }),
                            });
                            await parseResponse(response);
                            if (editingCarId === car.id) {
                              setEditingCarId("");
                            }
                          });
                        })()
                      }
                      className="h-9 min-w-[90px] flex-1 rounded-full border border-rose-300/40 px-3 py-1 text-xs text-rose-200 disabled:opacity-50 lg:flex-none"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
                {editingCarId === car.id ? (
                  <form
                    className="mt-3 grid gap-2 sm:grid-cols-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (
                        !carEditDraft.name.trim() ||
                        !carEditDraft.brand.trim() ||
                        !carEditDraft.category.trim() ||
                        !carEditDraft.pricePerDay
                      ) {
                        setError("Lengkapi data edit armada.");
                        return;
                      }
                      void runAction(async () => {
                        const response = await fetch("/api/admin/cars", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "update",
                            carId: car.id,
                            name: carEditDraft.name.trim(),
                            brand: carEditDraft.brand.trim(),
                            category: carEditDraft.category.trim(),
                            seats: Number(carEditDraft.seats),
                            fuelType: carEditDraft.fuelType.trim(),
                            transmission: carEditDraft.transmission.trim(),
                            pricePerDay: Number(carEditDraft.pricePerDay),
                            status: carEditDraft.status,
                          }),
                        });
                        await parseResponse(response);
                        setEditingCarId("");
                      });
                    }}
                  >
                    <input
                      value={carEditDraft.name}
                      onChange={(event) =>
                        setCarEditDraft((prev) => ({ ...prev, name: event.target.value }))
                      }
                      className="rounded-lg border border-white/20 bg-zinc-900 px-3 py-2 text-sm"
                      placeholder="Nama mobil"
                    />
                    <input
                      value={carEditDraft.brand}
                      onChange={(event) =>
                        setCarEditDraft((prev) => ({ ...prev, brand: event.target.value }))
                      }
                      className="rounded-lg border border-white/20 bg-zinc-900 px-3 py-2 text-sm"
                      placeholder="Merek"
                    />
                    <input
                      value={carEditDraft.category}
                      onChange={(event) =>
                        setCarEditDraft((prev) => ({ ...prev, category: event.target.value }))
                      }
                      className="rounded-lg border border-white/20 bg-zinc-900 px-3 py-2 text-sm"
                      placeholder="Kategori"
                    />
                    <input
                      type="number"
                      min={2}
                      value={carEditDraft.seats}
                      onChange={(event) =>
                        setCarEditDraft((prev) => ({ ...prev, seats: event.target.value }))
                      }
                      className="rounded-lg border border-white/20 bg-zinc-900 px-3 py-2 text-sm"
                      placeholder="Jumlah kursi"
                    />
                    <select
                      value={carEditDraft.transmission}
                      onChange={(event) =>
                        setCarEditDraft((prev) => ({ ...prev, transmission: event.target.value }))
                      }
                      className="rounded-lg border border-white/20 bg-zinc-900 px-3 py-2 text-sm"
                    >
                      <option value="Automatic">Automatic</option>
                      <option value="Manual">Manual</option>
                    </select>
                    <select
                      value={carEditDraft.fuelType}
                      onChange={(event) =>
                        setCarEditDraft((prev) => ({ ...prev, fuelType: event.target.value }))
                      }
                      className="rounded-lg border border-white/20 bg-zinc-900 px-3 py-2 text-sm"
                    >
                      <option value="Bensin">Bensin</option>
                      <option value="Solar">Solar</option>
                      <option value="Listrik">Listrik</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={carEditDraft.pricePerDay}
                      onChange={(event) =>
                        setCarEditDraft((prev) => ({ ...prev, pricePerDay: event.target.value }))
                      }
                      className="rounded-lg border border-white/20 bg-zinc-900 px-3 py-2 text-sm"
                      placeholder="Harga/hari"
                    />
                    <select
                      value={carEditDraft.status}
                      onChange={(event) =>
                        setCarEditDraft((prev) => ({
                          ...prev,
                          status: event.target.value as CarStatus,
                        }))
                      }
                      className="rounded-lg border border-white/20 bg-zinc-900 px-3 py-2 text-sm sm:col-span-2"
                    >
                      <option value="available">Tersedia</option>
                      <option value="rented">Disewa</option>
                      <option value="service">Servis</option>
                    </select>
                    <div className="flex flex-wrap gap-2 sm:col-span-2">
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="rounded-full bg-cyan-400 px-4 py-2 text-sm font-semibold text-zinc-950 disabled:opacity-60"
                      >
                        Simpan Edit
                      </button>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => setEditingCarId("")}
                        className="rounded-full border border-white/20 px-4 py-2 text-sm text-zinc-200 disabled:opacity-60"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>
            ))}
          </div>
        </article>
        ) : null}

        {showBooking ? (
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Monitoring Booking</h2>
          <div className="mt-4 space-y-3">
            {overview.bookings.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400">
                Belum ada booking masuk.
              </p>
            ) : null}
            {overview.bookings.map((booking) => (
              <div key={booking.id} className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{booking.userName}</p>
                    <p className="text-xs text-zinc-400">
                      {booking.carName} · {new Date(booking.pickupAt).toLocaleDateString("id-ID")} -{" "}
                      {new Date(booking.returnAt).toLocaleDateString("id-ID")}
                    </p>
                  </div>
                  <select
                    defaultValue={booking.status}
                    disabled={isLoading}
                    onChange={(event) =>
                      runAction(async () => {
                        const response = await fetch("/api/admin/bookings", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            bookingId: booking.id,
                            status: event.target.value,
                          }),
                        });
                        await parseResponse(response);
                      })
                    }
                    className="min-w-[150px] rounded-lg border border-white/20 bg-zinc-900 px-3 py-1 text-sm"
                  >
                    <option value="pending">Menunggu</option>
                    <option value="approved">Disetujui</option>
                    <option value="rejected">Ditolak</option>
                    <option value="active">Sedang Berjalan</option>
                    <option value="completed">Selesai</option>
                    <option value="cancelled">Dibatalkan</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </article>
        ) : null}
      </section>
      ) : null}

      {showBooking || showUser || showPembayaran ? (
      <section className="grid gap-6 xl:grid-cols-2">
        {showUser ? (
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Manajemen User</h2>
          <div className="mt-4 space-y-3">
            {overview.users.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400">
                Belum ada data user.
              </p>
            ) : null}
            {overview.users.map((item) => (
              <div key={item.id} className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-zinc-400">{item.email}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      disabled={isLoading || item.isVerified}
                      onClick={() =>
                        runAction(async () => {
                          const response = await fetch("/api/admin/users", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ userId: item.id, isVerified: true }),
                          });
                          await parseResponse(response);
                        })
                      }
                      className="rounded-full border border-cyan-300/40 px-3 py-1 text-xs text-cyan-200 disabled:opacity-50"
                    >
                      Verifikasi
                    </button>
                    <button
                      disabled={isLoading}
                      onClick={() =>
                        (() => {
                          const targetState = !item.isSuspended;
                          const confirmed = window.confirm(
                            targetState
                              ? `Nonaktifkan akun ${item.name}?`
                              : `Aktifkan kembali akun ${item.name}?`,
                          );
                          if (!confirmed) {
                            return;
                          }
                          void runAction(async () => {
                            const response = await fetch("/api/admin/users", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                userId: item.id,
                                isSuspended: targetState,
                              }),
                            });
                            await parseResponse(response);
                          });
                        })()
                      }
                      className="rounded-full border border-rose-300/40 px-3 py-1 text-xs text-rose-200 disabled:opacity-50"
                    >
                      {item.isSuspended ? "Aktifkan" : "Nonaktifkan"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </article>
        ) : null}

        {showPembayaran ? (
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Pembayaran</h2>
          <div className="mt-4 space-y-3">
            {overview.payments.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400">
                Belum ada data pembayaran.
              </p>
            ) : null}
            {overview.payments.map((payment) => (
              <div key={payment.id} className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{payment.invoiceNo}</p>
                    <p className="text-xs text-zinc-400">
                      Rp {payment.amount.toLocaleString("id-ID")} · {payment.method}
                    </p>
                  </div>
                  <select
                    defaultValue={payment.status}
                    disabled={isLoading}
                    onChange={(event) =>
                      runAction(async () => {
                        const response = await fetch("/api/admin/payments", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            paymentId: payment.id,
                            status: event.target.value,
                          }),
                        });
                        await parseResponse(response);
                      })
                    }
                    className="min-w-[150px] rounded-lg border border-white/20 bg-zinc-900 px-3 py-1 text-sm"
                  >
                    <option value="pending">Menunggu</option>
                    <option value="confirmed">Dikonfirmasi</option>
                    <option value="refunded">Dikembalikan</option>
                    <option value="failed">Gagal</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </article>
        ) : null}
      </section>
      ) : null}

      {showOperasional || showNotifikasi ? (
      <section className="grid gap-6">
        {showOperasional ? (
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Operasional Servis</h2>
          <form onSubmit={handleCreateMaintenance} className="mt-4 grid gap-3">
            <select
              value={maintenanceDraft.carId}
              onChange={(event) =>
                setMaintenanceDraft((prev) => ({ ...prev, carId: event.target.value }))
              }
              className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
            >
              <option value="">Pilih mobil</option>
              {overview.cars.map((car) => (
                <option key={car.id} value={car.id}>
                  {car.name}
                </option>
              ))}
            </select>
            <input
              value={maintenanceDraft.title}
              onChange={(event) =>
                setMaintenanceDraft((prev) => ({ ...prev, title: event.target.value }))
              }
              placeholder="Judul task servis"
              className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
            />
            <input
              type="date"
              value={maintenanceDraft.dueDate}
              onChange={(event) =>
                setMaintenanceDraft((prev) => ({ ...prev, dueDate: event.target.value }))
              }
              className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
            />
            <button
              disabled={isLoading}
              className="rounded-full bg-cyan-400 px-4 py-2 font-semibold text-zinc-950 disabled:opacity-60"
              type="submit"
            >
              Buat Task Servis
            </button>
          </form>

          <div className="mt-6 space-y-3">
            {overview.maintenance.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400">
                Belum ada task maintenance.
              </p>
            ) : null}
            {overview.maintenance.map((task) => (
              <div key={task.id} className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{task.title}</p>
                    <p className="text-xs text-zinc-400">
                        {task.carName} · Jatuh tempo {new Date(task.dueDate).toLocaleDateString("id-ID")}
                    </p>
                  </div>
                  <select
                    defaultValue={task.status}
                    disabled={isLoading}
                    onChange={(event) =>
                      runAction(async () => {
                        const response = await fetch("/api/admin/maintenance", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ taskId: task.id, status: event.target.value }),
                        });
                        await parseResponse(response);
                      })
                    }
                    className="min-w-[150px] rounded-lg border border-white/20 bg-zinc-900 px-3 py-1 text-sm"
                  >
                    <option value="pending">Menunggu</option>
                    <option value="in_progress">Sedang dikerjakan</option>
                    <option value="done">Selesai</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </article>
        ) : null}

        {showNotifikasi ? (
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Notifikasi Admin</h2>
          <div className="mt-4 space-y-3">
            {overview.notifications.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400">
                Tidak ada notifikasi admin.
              </p>
            ) : null}
            {overview.notifications.map((notification) => (
              <div
                key={notification.id}
                className={`rounded-xl border p-3 ${
                  notification.isRead
                    ? "border-white/10 bg-zinc-950/50"
                    : "border-amber-300/30 bg-amber-400/10"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{notification.title}</p>
                    <p className="text-xs text-zinc-300">{notification.body}</p>
                  </div>
                  <button
                    disabled={isLoading}
                    onClick={() =>
                      runAction(async () => {
                        const response = await fetch("/api/admin/notifications", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            notificationId: notification.id,
                            isRead: !notification.isRead,
                          }),
                        });
                        await parseResponse(response);
                      })
                    }
                    className="rounded-full border border-white/20 px-3 py-1 text-xs"
                  >
                    {notification.isRead ? "Tandai belum dibaca" : "Tandai dibaca"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>
        ) : null}
      </section>
      ) : null}

      {showAudit ? (
      <section className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
        <h2 className="text-xl font-semibold">Audit Log</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-zinc-300">
              <tr>
                <th className="py-2 pr-4">Waktu</th>
                  <th className="py-2 pr-4">Aksi</th>
                  <th className="py-2 pr-4">Entitas</th>
                <th className="py-2 pr-4">ID</th>
              </tr>
            </thead>
            <tbody className="text-zinc-100">
              {overview.auditLogs.length === 0 ? (
                <tr className="border-t border-white/10">
                  <td className="py-2 pr-4 text-zinc-400" colSpan={4}>
                    Belum ada aktivitas audit.
                  </td>
                </tr>
              ) : null}
              {overview.auditLogs.map((log) => (
                <tr key={log.id} className="border-t border-white/10">
                  <td className="py-2 pr-4">
                    {new Date(log.createdAt).toLocaleString("id-ID")}
                  </td>
                  <td className="py-2 pr-4">{log.action}</td>
                  <td className="py-2 pr-4">{log.entityType}</td>
                  <td className="py-2 pr-4">{log.entityId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      ) : null}
    </div>
  );
}

