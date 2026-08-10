import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function LoadingState({
  label = "Loading BuildTrack data...",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-48 items-center justify-center rounded-2xl border bg-white/70 p-8 text-sm text-slate-500",
        className
      )}
    >
      <Loader2 className="mr-2 size-4 animate-spin text-teal-700" />
      {label}
    </div>
  );
}
