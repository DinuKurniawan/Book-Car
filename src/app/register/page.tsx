"use client";

import Link from "next/link";
import { useState } from "react";

export default function RegisterPage() {
  const [phone] = useState("6281384634526");
  const [message] = useState(
    "Halo Book Car, saya ingin booking mobil. Mohon info armada tersedia dan harga sewanya.",
  );
  const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

  return (
    <main className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 px-6 py-16 text-white">
      <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-white/5 p-8 shadow-xl">
        <h1 className="text-3xl font-bold">Booking via WhatsApp</h1>
        <p className="mt-2 text-sm text-zinc-300">
          Pendaftaran akun user dinonaktifkan. Untuk booking, langsung chat admin kami.
        </p>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-6 block w-full rounded-full bg-emerald-400 px-6 py-3 text-center font-semibold text-zinc-950 transition hover:bg-emerald-300"
        >
          Chat WhatsApp Sekarang
        </a>

        <p className="mt-6 text-center text-sm text-zinc-300">
          Admin internal?{" "}
          <Link href="/login" className="font-semibold text-cyan-300 hover:text-cyan-200">
            Login di sini
          </Link>
        </p>
      </div>
    </main>
  );
}

