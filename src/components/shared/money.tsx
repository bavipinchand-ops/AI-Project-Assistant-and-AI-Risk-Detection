import { formatINR, type MoneyLike } from "@/lib/calculations";
import { cn } from "@/lib/utils";

export function Money({ value, className }: { value: MoneyLike | null | undefined; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{formatINR(value ?? 0)}</span>;
}
