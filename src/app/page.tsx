"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const features = [
  {
    title: "Booking Cepat",
    description: "Pilih mobil, tentukan jadwal, dan konfirmasi hanya dalam beberapa klik.",
  },
  {
    title: "Armada Premium",
    description: "Dari city car sampai SUV, semua unit terawat dan siap jalan.",
  },
  {
    title: "Harga Transparan",
    description: "Tanpa biaya tersembunyi, rincian harga langsung terlihat sejak awal.",
  },
];

type CarType = {
  id: string;
  name: string;
  brand: string;
  category: string;
  imageUrl: string;
  seats: number;
  pricePerDay: number;
  transmission: string;
  fuelType: string;
  status: "available" | "rented" | "service";
};

export default function Home() {
  const whatsappNumber = "6281384634526";
  const [dynamicCars, setDynamicCars] = useState<CarType[]>([]);
  const [activeCarDetail, setActiveCarDetail] = useState<CarType | null>(null);
  const [activeCategory, setActiveCategory] = useState("Semua");
  const allCars = dynamicCars;
  const categories = ["Semua", ...new Set(allCars.map((car) => car.category))];
  const visibleCars =
    activeCategory === "Semua"
      ? allCars
      : allCars.filter((car) => car.category === activeCategory);
  const whatsappMessage =
    "Halo Book Car, saya ingin booking mobil. Mohon info armada tersedia dan harga sewanya.";
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;

  useEffect(() => {
    let mounted = true;
    async function loadCars() {
      try {
        const response = await fetch("/api/public/cars");
        const payload = (await response.json()) as { cars?: CarType[] };
        if (!response.ok || !payload.cars) {
          return;
        }
        if (mounted) {
          setDynamicCars(payload.cars);
        }
      } catch {
        if (mounted) {
          setDynamicCars([]);
        }
      }
    }
    void loadCars();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col px-6 py-10 sm:px-10 lg:px-14">
        <header className="mb-16 flex items-center justify-between">
          <span className="text-xl font-bold tracking-wide">Book Car</span>
          <div className="flex items-center gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-cyan-400 px-5 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-cyan-300"
            >
              Booking WA
            </a>
          </div>
        </header>

        <section className="grid gap-10 lg:grid-cols-1 lg:items-center">
          <div className="space-y-6">
            <p className="inline-flex rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-1 text-sm text-cyan-200">
              Modern Car Rental Experience
            </p>
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
              Sewa mobil modern, nyaman, dan siap kapan pun Anda butuh.
            </h1>
            <p className="max-w-xl text-base text-zinc-300 sm:text-lg">
              Book Car membantu Anda memesan kendaraan secara cepat dengan tampilan
              yang intuitif, aman, dan profesional.
            </p>
            <div className="flex flex-wrap gap-4">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-cyan-400 px-6 py-3 font-semibold text-zinc-950 transition hover:bg-cyan-300"
              >
                Booking via WA
              </a>
              <a
                href="#tipe-mobil"
                className="rounded-full border border-white/25 px-6 py-3 font-semibold transition hover:bg-white/10"
              >
                Lihat Armada
              </a>
            </div>
          </div>

        </section>

        <section id="tipe-mobil" className="mt-20">
          <div className="mb-8">
            <h2 className="text-2xl font-bold sm:text-3xl">Tipe Mobil</h2>
            <p className="mt-2 text-zinc-300">
              Pilih kendaraan sesuai kebutuhan sewa Anda.
            </p>
          </div>
          <div className="mb-6 flex flex-wrap gap-3">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                  activeCategory === category
                    ? "border-cyan-300 bg-cyan-300/20 text-cyan-100"
                    : "border-white/20 text-zinc-200 hover:bg-white/10"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
          {visibleCars.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-zinc-300">
              Armada belum tersedia. Tambahkan mobil dari dashboard admin agar tampil di sini.
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {visibleCars.map((car) => (
                <article
                  key={car.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5 shadow-lg transition hover:-translate-y-1 hover:border-cyan-300/40 hover:bg-white/10"
                >
                  <div className="mb-4 overflow-hidden rounded-xl border border-white/10 bg-zinc-950/60 p-2">
                    <Image
                      src={car.imageUrl}
                      alt={`${car.name} photo`}
                      width={360}
                      height={180}
                      className="h-[180px] w-full object-contain"
                    />
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="break-words text-lg font-semibold leading-tight">{car.name}</h3>
                    <span className="rounded-full bg-cyan-300/20 px-3 py-1 text-xs font-medium text-cyan-200">
                      {car.status === "available" ? "Tersedia" : car.status}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-medium uppercase tracking-wide text-cyan-200">
                    Kategori: {car.category}
                  </p>
                  <p className="mt-3 break-words text-sm text-zinc-300">{car.brand}</p>
                  <p className="mt-1 break-words text-sm text-zinc-400">{car.seats} Penumpang</p>
                  <p className="mt-1 break-words text-sm text-zinc-400">{car.transmission}</p>
                  <p className="mt-1 break-words text-sm text-zinc-400">{car.fuelType}</p>
                  <p className="mt-4 font-medium text-cyan-300">
                    Mulai Rp{car.pricePerDay.toLocaleString("id-ID")}/hari
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveCarDetail(car)}
                    className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-cyan-300/40 px-4 py-2 text-sm font-medium text-cyan-200 transition hover:bg-cyan-300/10"
                  >
                    Detail Tipe
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <section id="fitur" className="mt-20 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <article
              key={feature.title}
              className="rounded-2xl border border-white/10 bg-white/5 p-6 shadow-lg"
            >
              <h3 className="text-lg font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm leading-6 text-zinc-300">
                {feature.description}
              </p>
            </article>
          ))}
        </section>

        <section
          id="booking"
          className="mt-20 rounded-3xl border border-cyan-300/20 bg-cyan-300/10 p-8 text-center"
        >
          <h2 className="text-2xl font-bold sm:text-3xl">
            Siap mulai sewa mobil Anda?
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-zinc-200">
            Booking cepat via WhatsApp admin dengan format yang jelas dan langsung diproses.
          </p>
          <div className="mx-auto mt-8 grid w-full max-w-4xl gap-4 rounded-2xl border border-white/10 bg-zinc-950/40 p-5 text-left sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-wide text-cyan-200">Langkah 1</p>
              <p className="mt-1 text-sm text-zinc-200">Pilih armada yang sesuai kebutuhan.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-wide text-cyan-200">Langkah 2</p>
              <p className="mt-1 text-sm text-zinc-200">Klik tombol WhatsApp untuk mulai chat.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-wide text-cyan-200">Langkah 3</p>
              <p className="mt-1 text-sm text-zinc-200">Admin konfirmasi unit dan jadwal sewa.</p>
            </div>
          </div>
          <div className="mt-6">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center rounded-full bg-emerald-400 px-7 py-3 font-semibold text-zinc-900 transition hover:bg-emerald-300"
            >
              Lanjut Booking via WhatsApp
            </a>
          </div>
        </section>
      </div>

      {activeCarDetail ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900 p-4 text-white shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold sm:text-2xl">{activeCarDetail.name}</h3>
                  <p className="mt-1 text-cyan-300">
                    Mulai Rp{activeCarDetail.pricePerDay.toLocaleString("id-ID")}/hari
                  </p>
                </div>
              <button
                type="button"
                onClick={() => setActiveCarDetail(null)}
                className="rounded-full border border-white/20 px-3 py-1 text-sm transition hover:bg-white/10"
              >
                Tutup
              </button>
            </div>

            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <p>Merek: {activeCarDetail.brand}</p>
              <p>Kategori: {activeCarDetail.category}</p>
              <p>{activeCarDetail.seats} Penumpang</p>
              <p>{activeCarDetail.transmission}</p>
              <p>{activeCarDetail.fuelType}</p>
            </div>

            <div className="mt-6 flex gap-3">
              <a
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                  `Halo Book Car, saya ingin booking mobil ${activeCarDetail.name}. Mohon info ketersediaan dan harga sewa.`,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-cyan-400 px-5 py-2 font-semibold text-zinc-950 transition hover:bg-cyan-300"
              >
                Booking Mobil Ini
              </a>
              <button
                type="button"
                onClick={() => setActiveCarDetail(null)}
                className="rounded-full border border-white/20 px-5 py-2 font-semibold transition hover:bg-white/10"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
