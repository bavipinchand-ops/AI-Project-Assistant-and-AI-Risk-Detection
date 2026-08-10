import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { titleCase } from "@/lib/client-api";

const toneClasses: Record<string, string> = {
  APPROVED: "border-teal-200 bg-teal-50 text-teal-700",
  COMPLETED: "border-teal-200 bg-teal-50 text-teal-700",
  DELIVERED: "border-teal-200 bg-teal-50 text-teal-700",
  HEALTHY: "border-teal-200 bg-teal-50 text-teal-700",
  IN_PROGRESS: "border-sky-200 bg-sky-50 text-sky-700",
  PENDING: "border-amber-200 bg-amber-50 text-amber-700",
  PENDING_APPROVAL: "border-amber-200 bg-amber-50 text-amber-700",
  REQUESTED: "border-amber-200 bg-amber-50 text-amber-700",
  AT_RISK: "border-amber-200 bg-amber-50 text-amber-700",
  BLOCKED: "border-red-200 bg-red-50 text-red-700",
  CANCELLED: "border-slate-200 bg-slate-100 text-slate-600",
  CRITICAL: "border-red-200 bg-red-50 text-red-700",
  DELAYED: "border-red-200 bg-red-50 text-red-700",
  HIGH: "border-orange-200 bg-orange-50 text-orange-700",
  LOW: "border-slate-200 bg-slate-50 text-slate-600",
  MEDIUM: "border-blue-200 bg-blue-50 text-blue-700",
  NOT_STARTED: "border-slate-200 bg-slate-50 text-slate-600",
  ON_HOLD: "border-amber-200 bg-amber-50 text-amber-700",
  OPEN: "border-red-200 bg-red-50 text-red-700",
  REJECTED: "border-red-200 bg-red-50 text-red-700",
  RESOLVED: "border-teal-200 bg-teal-50 text-teal-700",
};

export function StatusBadge({
  value,
  className,
}: {
  value: string | null | undefined;
  className?: string;
}) {
  const normalized = value ?? "UNKNOWN";
  return (
    <Badge
      variant="outline"
      className={cn("rounded-full px-2.5 py-0.5 font-medium", toneClasses[normalized], className)}
    >
      {titleCase(normalized)}
    </Badge>
  );
}
