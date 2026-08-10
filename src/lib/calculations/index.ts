export type MoneyLike = number | string | { toString(): string };

export function toNumber(value: MoneyLike | null | undefined): number {
  if (value == null) return 0;
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value) || 0;
  return Number(value.toString()) || 0;
}

/** Estimated Amount = Quantity × Estimated Rate */
export function calcBoqEstimatedAmount(quantity: MoneyLike, estimatedRate: MoneyLike): number {
  return roundMoney(toNumber(quantity) * toNumber(estimatedRate));
}

/** Variance = Actual Amount − Estimated Amount */
export function calcBoqVariance(actualAmount: MoneyLike, estimatedAmount: MoneyLike): number {
  return roundMoney(toNumber(actualAmount) - toNumber(estimatedAmount));
}

/** Remaining Budget = Budget − Approved Expenses */
export function calcRemainingBudget(budget: MoneyLike, approvedExpensesTotal: MoneyLike): number {
  return roundMoney(toNumber(budget) - toNumber(approvedExpensesTotal));
}

export function calcBudgetVariance(budget: MoneyLike, actualSpend: MoneyLike): number {
  return roundMoney(toNumber(actualSpend) - toNumber(budget));
}

/**
 * Project completion = average of task completion percentages (equal weight).
 * Soft-deleted / empty task lists return 0.
 */
export function calcProjectCompletion(completionPercents: number[]): number {
  if (completionPercents.length === 0) return 0;
  const sum = completionPercents.reduce((acc, n) => acc + clampPercent(n), 0);
  return Math.round(sum / completionPercents.length);
}

export function isDelayedTask(opts: {
  today: Date;
  dueDate: Date | null | undefined;
  status: string;
}): boolean {
  if (!opts.dueDate) return false;
  if (opts.status === "COMPLETED") return false;
  return startOfDay(opts.today) > startOfDay(opts.dueDate);
}

export function isDelayedMaterial(opts: {
  today: Date;
  requiredDate: Date;
  status: string;
}): boolean {
  if (opts.status === "DELIVERED" || opts.status === "CANCELLED") return false;
  return startOfDay(opts.today) > startOfDay(opts.requiredDate);
}

export function isOverdueIssue(opts: {
  today: Date;
  dueDate: Date | null | undefined;
  status: string;
}): boolean {
  if (!opts.dueDate) return false;
  if (opts.status === "CLOSED" || opts.status === "RESOLVED") return false;
  return startOfDay(opts.today) > startOfDay(opts.dueDate);
}

export type HealthStatus = "HEALTHY" | "AT_RISK" | "CRITICAL";

export interface HealthInput {
  delayedTasks: number;
  budget: number;
  actualSpend: number;
  delayedMaterials: number;
  criticalOpenIssues: number;
  overdueIssues: number;
}

export interface HealthResult {
  score: number;
  status: HealthStatus;
  reasons: string[];
}

/**
 * Health scoring (documented in product-requirements.md):
 * Start at 100.
 * - each delayed task −5 (cap −25)
 * - budget overspend >5% → −15; >15% → −25
 * - each delayed material −5 (cap −20)
 * - each critical open issue −10
 * - each overdue issue −5 (cap −15)
 * ≥80 Healthy · 50–79 At Risk · <50 Critical
 */
export function calcProjectHealth(input: HealthInput): HealthResult {
  let score = 100;
  const reasons: string[] = [];

  const taskPenalty = Math.min(25, input.delayedTasks * 5);
  if (taskPenalty > 0) {
    score -= taskPenalty;
    reasons.push(
      `${input.delayedTasks} task${input.delayedTasks === 1 ? " is" : "s are"} overdue.`
    );
  }

  const overspendPct =
    input.budget > 0 ? ((input.actualSpend - input.budget) / input.budget) * 100 : 0;
  if (overspendPct > 15) {
    score -= 25;
    reasons.push(`Current spending is ${overspendPct.toFixed(0)}% above budget.`);
  } else if (overspendPct > 5) {
    score -= 15;
    reasons.push(`Current spending is ${overspendPct.toFixed(0)}% above planned spending.`);
  }

  const materialPenalty = Math.min(20, input.delayedMaterials * 5);
  if (materialPenalty > 0) {
    score -= materialPenalty;
    reasons.push(
      `${input.delayedMaterials} material delivery${input.delayedMaterials === 1 ? " is" : "ies are"} delayed.`
    );
  }

  if (input.criticalOpenIssues > 0) {
    score -= input.criticalOpenIssues * 10;
    reasons.push(
      `${input.criticalOpenIssues} critical issue${input.criticalOpenIssues === 1 ? "" : "s"} open.`
    );
  }

  const overduePenalty = Math.min(15, input.overdueIssues * 5);
  if (overduePenalty > 0) {
    score -= overduePenalty;
    reasons.push(
      `${input.overdueIssues} issue${input.overdueIssues === 1 ? " is" : "s are"} overdue.`
    );
  }

  score = Math.max(0, Math.min(100, score));
  const status: HealthStatus = score >= 80 ? "HEALTHY" : score >= 50 ? "AT_RISK" : "CRITICAL";

  if (reasons.length === 0) {
    reasons.push("Schedule, budget, procurement and issues are within healthy ranges.");
  }

  return { score, status, reasons };
}

export function daysBetween(a: Date, b: Date): number {
  const ms = startOfDay(b).getTime() - startOfDay(a).getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

export function formatINR(amount: MoneyLike): string {
  const n = toNumber(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}

export function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function clampPercent(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function startOfDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
