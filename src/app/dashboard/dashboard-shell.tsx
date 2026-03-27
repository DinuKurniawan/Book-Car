"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

type DashboardLink = {
  href: string;
  label: string;
};

type Props = {
  user: {
    name: string;
    email: string;
    role: "admin" | "user";
  };
  links: DashboardLink[];
  children: React.ReactNode;
};

export default function DashboardShell({ user, links, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    setError("");
    setIsLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        const payload = (await response.json()) as { message?: string };
        throw new Error(payload.message ?? "Logout gagal.");
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logout gagal.");
      setIsLoggingOut(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-zinc-950 text-white">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-cyan-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 top-20 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl" />

      <div className="flex min-h-screen w-full gap-5 px-3 py-4 md:px-5 lg:px-6">
        <aside className="hidden w-80 shrink-0 rounded-3xl border border-white/15 bg-zinc-900/70 p-6 backdrop-blur-xl lg:block">
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-300">Book Car Dashboard</p>
          <p className="mt-4 break-words text-xl font-bold">{user.name}</p>
          <p className="break-all text-sm text-zinc-400">{user.email}</p>
          <p className="mt-3 inline-block rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-1 text-xs uppercase text-cyan-200">
            {user.role}
          </p>

          <nav className="mt-8 space-y-2">
            {links.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`block rounded-xl border px-3 py-2.5 text-sm transition ${
                    isActive
                      ? "border-cyan-300/40 bg-cyan-400/20 font-medium text-cyan-100 shadow-[0_0_24px_rgba(34,211,238,0.12)]"
                      : "border-transparent text-zinc-300 hover:border-white/10 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="mt-8 w-full rounded-full border border-rose-300/40 bg-rose-400/10 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-400/20 disabled:opacity-60"
          >
            {isLoggingOut ? "Memproses..." : "Logout"}
          </button>

          {error ? <p className="mt-3 text-xs text-rose-300">{error}</p> : null}
        </aside>

        <div className="min-w-0 flex-1 space-y-4">
          <header className="hidden rounded-2xl border border-white/10 bg-zinc-900/60 px-5 py-4 backdrop-blur-xl lg:block">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-zinc-400">Control Center</p>
                <h1 className="mt-1 break-words text-xl font-semibold text-white">
                  Dashboard {user.role}
                </h1>
              </div>
              <div className="max-w-[50%] break-words rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-zinc-200">
                {user.name}
              </div>
            </div>
          </header>

          <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-4 backdrop-blur-xl lg:hidden">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{user.name}</p>
                <p className="text-xs text-zinc-400">{user.role}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="rounded-full border border-rose-300/40 px-3 py-1 text-xs text-rose-200 disabled:opacity-60"
              >
                {isLoggingOut ? "..." : "Logout"}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {links.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`rounded-lg px-2 py-1 text-center text-xs ${
                      isActive
                        ? "bg-cyan-400/20 text-cyan-100"
                        : "bg-zinc-800/80 text-zinc-300"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/45 p-3 backdrop-blur-xl md:p-4">
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}


