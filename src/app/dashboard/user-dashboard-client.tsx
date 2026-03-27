"use client";

import { FormEvent, useState } from "react";

type UserOverview = {
  stats: {
    activeBookings: number;
    completedBookings: number;
    cancelledBookings: number;
    totalSpent: number;
  };
  activeBookings: Array<{
    id: string;
    carName: string;
    carBrand: string;
    pickupAt: string;
    returnAt: string;
    status: "approved" | "active" | "pending";
    totalPrice: number;
  }>;
  bookingHistory: Array<{
    id: string;
    carName: string;
    pickupAt: string;
    returnAt: string;
    status: "completed" | "cancelled" | "rejected";
    totalPrice: number;
    createdAt: string;
  }>;
  payments: Array<{
    id: string;
    bookingId: string;
    invoiceNo: string;
    amount: number;
    status: "pending" | "confirmed" | "refunded" | "failed";
    method: string;
    createdAt: string;
  }>;
  recommendations: Array<{
    carId: string;
    name: string;
    brand: string;
    category: string;
    pricePerDay: number;
    imageUrl: string;
  }>;
  profile: {
    name: string;
    email: string;
    phone: string;
    preferredCategory: string;
    notificationEnabled: boolean;
  };
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    isRead: boolean;
    createdAt: string;
  }>;
};

type Props = {
  initialOverview: UserOverview;
  section?:
    | "summary"
    | "booking-baru"
    | "booking-aktif"
    | "notifikasi"
    | "riwayat"
    | "pembayaran"
    | "rekomendasi"
    | "preferensi";
};

async function parseResponse(response: Response) {
  const payload = (await response.json()) as { message?: string };
  if (!response.ok) {
    throw new Error(payload.message ?? "Permintaan gagal.");
  }
}

export default function UserDashboardClient({ initialOverview, section = "summary" }: Props) {
  const [overview, setOverview] = useState(initialOverview);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [bookingDraft, setBookingDraft] = useState({
    carId: "",
    pickupAt: "",
    returnAt: "",
    notes: "",
  });
  const [profileDraft, setProfileDraft] = useState({
    name: initialOverview.profile.name,
    phone: initialOverview.profile.phone,
    preferredCategory: initialOverview.profile.preferredCategory,
    notificationEnabled: initialOverview.profile.notificationEnabled,
  });

  async function reloadOverview() {
    const response = await fetch("/api/user/overview", { cache: "no-store" });
    const payload = (await response.json()) as { overview?: UserOverview; message?: string };
    if (!response.ok || !payload.overview) {
      throw new Error(payload.message ?? "Gagal memuat dashboard user.");
    }
    setOverview(payload.overview);
    setProfileDraft({
      name: payload.overview.profile.name,
      phone: payload.overview.profile.phone,
      preferredCategory: payload.overview.profile.preferredCategory,
      notificationEnabled: payload.overview.profile.notificationEnabled,
    });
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

  async function handleCreateBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!bookingDraft.carId || !bookingDraft.pickupAt || !bookingDraft.returnAt) {
      setError("Lengkapi mobil, pickup, dan return terlebih dahulu.");
      return;
    }
    if (new Date(bookingDraft.returnAt).getTime() <= new Date(bookingDraft.pickupAt).getTime()) {
      setError("Tanggal return harus setelah pickup.");
      return;
    }
    await runAction(async () => {
      const response = await fetch("/api/user/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bookingDraft),
      });
      await parseResponse(response);
      setBookingDraft({ carId: "", pickupAt: "", returnAt: "", notes: "" });
    });
  }

  async function handleSavePreference(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      const response = await fetch("/api/user/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileDraft),
      });
      await parseResponse(response);
    });
  }

  const showSummary = section === "summary";
  const showBookingBaru = section === "booking-baru";
  const showBookingAktif = section === "booking-aktif";
  const showNotifikasi = section === "notifikasi";
  const showRiwayat = section === "riwayat";
  const showPembayaran = section === "pembayaran";
  const showRekomendasi = section === "rekomendasi";
  const showPreferensi = section === "preferensi";

  return (
    <div className="space-y-8">
      {error ? (
        <p className="rounded-2xl border border-rose-300/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-100 shadow-[0_0_20px_rgba(251,113,133,0.14)]">
          {error}
        </p>
      ) : null}

      {showSummary ? (
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-cyan-300/30 bg-gradient-to-br from-cyan-400/25 to-cyan-400/5 p-5 shadow-[0_12px_30px_rgba(34,211,238,0.16)]">
          <p className="text-sm text-cyan-100/80">Booking Aktif</p>
          <p className="mt-2 text-2xl font-bold">{overview.stats.activeBookings}</p>
        </article>
        <article className="rounded-2xl border border-emerald-300/30 bg-gradient-to-br from-emerald-400/25 to-emerald-400/5 p-5 shadow-[0_12px_30px_rgba(16,185,129,0.16)]">
          <p className="text-sm text-emerald-100/80">Sewa Selesai</p>
          <p className="mt-2 text-2xl font-bold">{overview.stats.completedBookings}</p>
        </article>
        <article className="rounded-2xl border border-amber-300/30 bg-gradient-to-br from-amber-400/25 to-amber-400/5 p-5 shadow-[0_12px_30px_rgba(251,191,36,0.16)]">
          <p className="text-sm text-amber-100/80">Booking Dibatalkan</p>
          <p className="mt-2 text-2xl font-bold">{overview.stats.cancelledBookings}</p>
        </article>
        <article className="rounded-2xl border border-indigo-300/30 bg-gradient-to-br from-indigo-400/25 to-indigo-400/5 p-5 shadow-[0_12px_30px_rgba(99,102,241,0.16)]">
          <p className="text-sm text-indigo-100/80">Total Pengeluaran</p>
          <p className="mt-2 text-2xl font-bold">
            Rp {overview.stats.totalSpent.toLocaleString("id-ID")}
          </p>
        </article>
      </section>
      ) : null}

      {showBookingBaru ? (
      <section className="grid gap-6">
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Booking Baru</h2>
          <form onSubmit={handleCreateBooking} className="mt-4 grid gap-3">
            <select
              value={bookingDraft.carId}
              onChange={(event) => setBookingDraft((prev) => ({ ...prev, carId: event.target.value }))}
              className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
            >
              <option value="">Pilih mobil</option>
              {overview.recommendations.map((car) => (
                <option key={car.carId} value={car.carId}>
                  {car.name} - Rp {car.pricePerDay.toLocaleString("id-ID")}/hari
                </option>
              ))}
            </select>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="datetime-local"
                value={bookingDraft.pickupAt}
                onChange={(event) =>
                  setBookingDraft((prev) => ({ ...prev, pickupAt: event.target.value }))
                }
                className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
              />
              <input
                type="datetime-local"
                value={bookingDraft.returnAt}
                onChange={(event) =>
                  setBookingDraft((prev) => ({ ...prev, returnAt: event.target.value }))
                }
                className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
              />
            </div>
            <textarea
              value={bookingDraft.notes}
              onChange={(event) => setBookingDraft((prev) => ({ ...prev, notes: event.target.value }))}
              placeholder="Catatan tambahan (opsional)"
              className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
            />
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-full bg-cyan-400 px-4 py-2 font-semibold text-zinc-950 disabled:opacity-60"
            >
              Buat Booking
            </button>
          </form>
        </article>
      </section>
      ) : null}

      {showBookingAktif ? (
      <section className="grid gap-6">
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Booking Aktif</h2>
          <div className="mt-4 space-y-3">
            {overview.activeBookings.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400">
                Tidak ada booking aktif saat ini.
              </p>
            ) : null}
            {overview.activeBookings.map((booking) => (
              <div key={booking.id} className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{booking.carName}</p>
                    <p className="text-xs text-zinc-400">
                      {new Date(booking.pickupAt).toLocaleString("id-ID")} -{" "}
                      {new Date(booking.returnAt).toLocaleString("id-ID")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-cyan-400/20 px-2 py-1 text-xs uppercase text-cyan-200">
                      {booking.status}
                    </span>
                    <button
                      disabled={isLoading}
                      onClick={() =>
                        (() => {
                          const confirmed = window.confirm("Batalkan booking ini?");
                          if (!confirmed) {
                            return;
                          }
                          void runAction(async () => {
                            const response = await fetch("/api/user/bookings", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ bookingId: booking.id, action: "cancel" }),
                            });
                            await parseResponse(response);
                          });
                        })()
                      }
                      className="rounded-full border border-rose-300/40 px-3 py-1 text-xs text-rose-200"
                    >
                      Batalkan
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>
      ) : null}

      {showNotifikasi ? (
      <section className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
        <h2 className="text-xl font-semibold">Notifikasi Saya</h2>
        <div className="mt-4 space-y-3">
          {overview.notifications.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400">
              Belum ada notifikasi.
            </p>
          ) : null}
          {overview.notifications.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border p-3 ${
                item.isRead ? "border-white/10 bg-zinc-950/50" : "border-cyan-300/30 bg-cyan-400/10"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-xs text-zinc-300">{item.body}</p>
                </div>
                <button
                  disabled={isLoading}
                  onClick={() =>
                    runAction(async () => {
                      const response = await fetch("/api/user/notifications", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          notificationId: item.id,
                          isRead: !item.isRead,
                        }),
                      });
                      await parseResponse(response);
                    })
                  }
                  className="rounded-full border border-white/20 px-3 py-1 text-xs"
                >
                  {item.isRead ? "Tandai belum dibaca" : "Tandai dibaca"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      ) : null}

      {showRiwayat ? (
      <section className="grid gap-6">
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Riwayat Sewa</h2>
          <div className="mt-4 space-y-3">
            {overview.bookingHistory.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400">
                Belum ada riwayat sewa.
              </p>
            ) : null}
            {overview.bookingHistory.map((item) => (
              <div key={item.id} className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                <p className="font-medium">{item.carName}</p>
                <p className="text-xs text-zinc-400">
                  {new Date(item.pickupAt).toLocaleDateString("id-ID")} -{" "}
                  {new Date(item.returnAt).toLocaleDateString("id-ID")}
                </p>
                <p className="mt-1 text-xs uppercase text-zinc-300">{item.status}</p>
              </div>
            ))}
          </div>
        </article>
      </section>
      ) : null}

      {showPembayaran ? (
      <section className="grid gap-6">
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Pembayaran & Invoice</h2>
          <div className="mt-4 space-y-3">
            {overview.payments.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400">
                Belum ada data pembayaran.
              </p>
            ) : null}
            {overview.payments.map((payment) => (
              <div key={payment.id} className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                <p className="font-medium">{payment.invoiceNo}</p>
                <p className="text-xs text-zinc-400">
                  Rp {payment.amount.toLocaleString("id-ID")} · {payment.method}
                </p>
                <p className="mt-1 text-xs uppercase text-zinc-300">{payment.status}</p>
              </div>
            ))}
          </div>
        </article>
      </section>
      ) : null}

      {showRekomendasi ? (
      <section className="grid gap-6">
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Rekomendasi Mobil</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {overview.recommendations.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-sm text-zinc-400 sm:col-span-2">
                Belum ada mobil tersedia saat ini.
              </p>
            ) : null}
            {overview.recommendations.map((car) => (
              <div key={car.carId} className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                <p className="font-medium">{car.name}</p>
                <p className="text-xs text-zinc-400">
                  {car.brand} · {car.category}
                </p>
                <p className="mt-1 text-sm text-cyan-200">
                  Rp {car.pricePerDay.toLocaleString("id-ID")}/hari
                </p>
              </div>
            ))}
          </div>
        </article>
      </section>
      ) : null}

      {showPreferensi ? (
      <section className="grid gap-6">
        <article className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6">
          <h2 className="text-xl font-semibold">Preferensi Akun</h2>
          <form onSubmit={handleSavePreference} className="mt-4 grid gap-3">
            <input
              value={profileDraft.name}
              onChange={(event) => setProfileDraft((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="Nama"
              className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
            />
            <input
              value={profileDraft.phone}
              onChange={(event) => setProfileDraft((prev) => ({ ...prev, phone: event.target.value }))}
              placeholder="Nomor HP"
              className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
            />
            <input
              value={profileDraft.preferredCategory}
              onChange={(event) =>
                setProfileDraft((prev) => ({ ...prev, preferredCategory: event.target.value }))
              }
              placeholder="Kategori favorit (SUV/MPV/City Car)"
              className="rounded-xl border border-white/20 bg-zinc-950/70 px-4 py-2"
            />
            <label className="flex items-center gap-2 text-sm text-zinc-200">
              <input
                type="checkbox"
                checked={profileDraft.notificationEnabled}
                onChange={(event) =>
                  setProfileDraft((prev) => ({ ...prev, notificationEnabled: event.target.checked }))
                }
              />
              Aktifkan notifikasi
            </label>
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-full bg-emerald-400 px-4 py-2 font-semibold text-zinc-950 disabled:opacity-60"
            >
              Simpan Preferensi
            </button>
          </form>
        </article>
      </section>
      ) : null}
    </div>
  );
}

