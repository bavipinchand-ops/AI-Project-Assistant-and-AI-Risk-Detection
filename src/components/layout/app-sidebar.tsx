"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Camera,
  CheckSquare,
  ClipboardList,
  FileText,
  FolderKanban,
  Hammer,
  Home,
  IndianRupee,
  PackageCheck,
  Settings,
  WalletCards,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/boq", label: "BOQ & Budget", icon: IndianRupee },
  { href: "/procurement", label: "Procurement", icon: PackageCheck },
  { href: "/reports", label: "Site Reports", icon: ClipboardList },
  { href: "/photos", label: "Photos", icon: Camera },
  { href: "/issues", label: "Issues", icon: AlertTriangle },
  { href: "/approvals", label: "Approvals", icon: Bell },
  { href: "/expenses", label: "Expenses", icon: WalletCards },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-3">
      <span className="grid size-10 place-items-center rounded-xl bg-teal-700 text-white shadow-sm">
        <Hammer className="size-5" />
      </span>
      {!compact ? (
        <span>
          <span className="block font-heading text-xl font-semibold tracking-tight text-slate-950">
            BuildTrack
          </span>
          <span className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
            Site command
          </span>
        </span>
      ) : null}
    </Link>
  );
}

export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-72 flex-col border-r border-slate-200 bg-white/90 px-4 py-5 backdrop-blur">
      <BrandMark />
      <nav className="mt-8 flex-1 space-y-1">
        {navItems.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950",
                active && "bg-teal-50 text-teal-800 ring-1 ring-teal-100"
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="rounded-2xl border border-teal-100 bg-teal-50/80 p-4 text-sm text-teal-900">
        <Home className="mb-3 size-5" />
        <p className="font-semibold">Built for Indian construction teams</p>
        <p className="mt-1 text-xs leading-5 text-teal-800/80">
          Track site progress, spend, approvals, and field reports in one place.
        </p>
      </div>
    </aside>
  );
}
