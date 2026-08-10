import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, HardHat, IndianRupee, ShieldCheck } from "lucide-react";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default async function Home() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <main className="min-h-screen overflow-hidden bg-slate-50">
      <section className="relative isolate px-6 py-8 sm:px-10 lg:px-16">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_15%,rgba(20,184,166,0.18),transparent_28%),linear-gradient(135deg,rgba(15,23,42,0.06),transparent_35%)]" />
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-teal-700 text-white shadow-sm">
              <HardHat className="size-5" />
            </span>
            <span className="font-heading text-2xl font-semibold tracking-tight text-slate-950">
              BuildTrack
            </span>
          </Link>
          <div className="flex gap-2">
            <Button variant="ghost" render={<Link href="/login" />}>
              Login
            </Button>
            <Button render={<Link href="/signup" />}>Start free</Button>
          </div>
        </div>

        <div className="mx-auto grid max-w-7xl gap-12 py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-28">
          <div>
            <p className="mb-4 inline-flex rounded-full border border-teal-200 bg-white/80 px-3 py-1 text-sm font-semibold text-teal-800 shadow-sm">
              Construction B2B SaaS for project teams
            </p>
            <h1 className="font-heading text-5xl font-semibold tracking-tight text-slate-950 sm:text-6xl">
              Bring site progress, budgets, and approvals into one command view.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
              BuildTrack helps contractors, project managers, site engineers, and homeowners
              coordinate daily reports, BOQ spend, procurement delays, photos, and decisions.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" className="h-12 rounded-xl px-5" render={<Link href="/signup" />}>
                Create account <ArrowRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="h-12 rounded-xl px-5"
                render={<Link href="/login" />}
              >
                Login to demo
              </Button>
            </div>
            <div className="mt-10 grid gap-4 text-sm text-slate-600 sm:grid-cols-3">
              {[
                ["Real APIs", "Every screen reads and mutates project data."],
                ["INR budgets", "Formatted for Indian construction workflows."],
                ["Mobile-first field ops", "Reports, photos, tasks, and issues fit the site."],
              ].map(([title, copy]) => (
                <div key={title} className="rounded-2xl border border-slate-200 bg-white/80 p-4">
                  <CheckCircle2 className="mb-3 size-5 text-teal-700" />
                  <p className="font-semibold text-slate-950">{title}</p>
                  <p className="mt-1">{copy}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-200 bg-white p-4 shadow-2xl shadow-slate-200">
            <div className="rounded-[1.5rem] bg-slate-950 p-5 text-white">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <p className="text-sm text-teal-200">Green Valley Residence</p>
                  <p className="font-heading text-2xl font-semibold">Project health</p>
                </div>
                <span className="rounded-full bg-teal-500/20 px-3 py-1 text-sm text-teal-100">
                  At Risk
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-white/10 p-4">
                  <IndianRupee className="mb-4 size-5 text-teal-200" />
                  <p className="text-sm text-slate-300">Committed + spent</p>
                  <p className="mt-2 text-2xl font-semibold">₹38.4L</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-4">
                  <ShieldCheck className="mb-4 size-5 text-teal-200" />
                  <p className="text-sm text-slate-300">Pending approvals</p>
                  <p className="mt-2 text-2xl font-semibold">4 decisions</p>
                </div>
              </div>
              <div className="mt-4 rounded-2xl bg-white p-4 text-slate-950">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold">Overall progress</span>
                  <span className="font-semibold text-teal-700">63%</span>
                </div>
                <div className="mt-3 h-3 rounded-full bg-slate-100">
                  <div className="h-3 w-[63%] rounded-full bg-teal-600" />
                </div>
                <div className="mt-5 space-y-3 text-sm text-slate-600">
                  <p>2 delayed material deliveries affecting masonry.</p>
                  <p>Critical quality issue awaiting repair method statement.</p>
                  <p>Daily reports and photo evidence synced to the project timeline.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
