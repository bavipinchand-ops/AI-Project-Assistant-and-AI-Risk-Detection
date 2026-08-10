import Link from "next/link";
import { HardHat } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-10">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_10%,rgba(20,184,166,0.18),transparent_28%),radial-gradient(circle_at_80%_80%,rgba(15,23,42,0.10),transparent_30%)]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(15,23,42,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.06)_1px,transparent_1px)] bg-[size:42px_42px]" />
      <div className="w-full max-w-md">
        <Link href="/" className="mx-auto mb-8 flex w-fit items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-teal-700 text-white shadow-lg shadow-teal-700/20">
            <HardHat className="size-6" />
          </span>
          <span>
            <span className="block font-heading text-3xl font-semibold tracking-tight text-slate-950">
              BuildTrack
            </span>
            <span className="text-xs font-semibold uppercase tracking-[0.22em] text-teal-700">
              Construction command center
            </span>
          </span>
        </Link>
        <div className="rounded-[1.75rem] border border-slate-200 bg-white/95 p-6 shadow-2xl shadow-slate-200/70 backdrop-blur sm:p-8">
          {children}
        </div>
      </div>
    </main>
  );
}
