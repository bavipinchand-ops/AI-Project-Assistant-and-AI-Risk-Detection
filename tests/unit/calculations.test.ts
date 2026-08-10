import { describe, expect, it } from "vitest";
import {
  calcBoqEstimatedAmount,
  calcBoqVariance,
  calcBudgetVariance,
  calcProjectCompletion,
  calcProjectHealth,
  calcRemainingBudget,
  clampPercent,
  daysBetween,
  formatINR,
  isDelayedMaterial,
  isDelayedTask,
  isOverdueIssue,
  roundMoney,
  startOfDay,
  toNumber,
} from "@/lib/calculations";

const date = (value: string) => new Date(`${value}T00:00:00.000Z`);

describe("calculation helpers", () => {
  it("normalizes money-like values to numbers", () => {
    expect(toNumber(1250)).toBe(1250);
    expect(toNumber("4500.25")).toBe(4500.25);
    expect(toNumber({ toString: () => "980.5" })).toBe(980.5);
    expect(toNumber(null)).toBe(0);
    expect(toNumber("not-a-number")).toBe(0);
  });

  it("calculates BOQ estimated amount and variance", () => {
    expect(calcBoqEstimatedAmount(125.5, 42.25)).toBe(5302.38);
    expect(calcBoqVariance(5600, 5302.38)).toBe(297.62);
    expect(calcBoqVariance("5000", "5500")).toBe(-500);
  });

  it("calculates budget remaining and spend variance", () => {
    expect(calcRemainingBudget(4_500_000, 2_850_000)).toBe(1_650_000);
    expect(calcBudgetVariance(4_500_000, 2_850_000)).toBe(-1_650_000);
    expect(calcBudgetVariance(4_500_000, 4_900_000)).toBe(400_000);
  });

  it("averages clamped task completion percentages", () => {
    expect(calcProjectCompletion([100, 80, 60, 40])).toBe(70);
    expect(calcProjectCompletion([120, 80, Number.NaN, -10])).toBe(45);
    expect(calcProjectCompletion([])).toBe(0);
  });

  it("detects delayed tasks only when incomplete and past due", () => {
    const today = date("2026-08-10");

    expect(isDelayedTask({ today, dueDate: date("2026-08-09"), status: "IN_PROGRESS" })).toBe(
      true
    );
    expect(isDelayedTask({ today, dueDate: date("2026-08-09"), status: "COMPLETED" })).toBe(
      false
    );
    expect(isDelayedTask({ today, dueDate: date("2026-08-10"), status: "BLOCKED" })).toBe(false);
    expect(isDelayedTask({ today, dueDate: null, status: "IN_PROGRESS" })).toBe(false);
  });

  it("detects delayed materials unless delivered or cancelled", () => {
    const today = date("2026-08-10");

    expect(
      isDelayedMaterial({ today, requiredDate: date("2026-08-01"), status: "ORDERED" })
    ).toBe(true);
    expect(
      isDelayedMaterial({ today, requiredDate: date("2026-08-01"), status: "DELIVERED" })
    ).toBe(false);
    expect(
      isDelayedMaterial({ today, requiredDate: date("2026-08-01"), status: "CANCELLED" })
    ).toBe(false);
    expect(
      isDelayedMaterial({ today, requiredDate: date("2026-08-10"), status: "REQUESTED" })
    ).toBe(false);
  });

  it("detects overdue issues only while unresolved", () => {
    const today = date("2026-08-10");

    expect(isOverdueIssue({ today, dueDate: date("2026-08-08"), status: "OPEN" })).toBe(true);
    expect(isOverdueIssue({ today, dueDate: date("2026-08-08"), status: "RESOLVED" })).toBe(
      false
    );
    expect(isOverdueIssue({ today, dueDate: date("2026-08-08"), status: "CLOSED" })).toBe(false);
    expect(isOverdueIssue({ today, dueDate: undefined, status: "OPEN" })).toBe(false);
  });

  it("scores project health across schedule, budget, procurement, and issue risks", () => {
    expect(
      calcProjectHealth({
        delayedTasks: 0,
        budget: 4_500_000,
        actualSpend: 2_000_000,
        delayedMaterials: 0,
        criticalOpenIssues: 0,
        overdueIssues: 0,
      })
    ).toEqual({
      score: 100,
      status: "HEALTHY",
      reasons: ["Schedule, budget, procurement and issues are within healthy ranges."],
    });

    const atRisk = calcProjectHealth({
      delayedTasks: 3,
      budget: 4_500_000,
      actualSpend: 4_800_000,
      delayedMaterials: 2,
      criticalOpenIssues: 0,
      overdueIssues: 1,
    });
    expect(atRisk.score).toBe(55);
    expect(atRisk.status).toBe("AT_RISK");
    expect(atRisk.reasons).toEqual(
      expect.arrayContaining([
        "3 tasks are overdue.",
        "Current spending is 7% above planned spending.",
        "2 material deliveries are delayed.",
        "1 issue is overdue.",
      ])
    );

    const critical = calcProjectHealth({
      delayedTasks: 6,
      budget: 4_500_000,
      actualSpend: 5_300_000,
      delayedMaterials: 5,
      criticalOpenIssues: 2,
      overdueIssues: 4,
    });
    expect(critical.score).toBe(15);
    expect(critical.status).toBe("CRITICAL");
  });

  it("handles date and formatting utilities", () => {
    expect(daysBetween(date("2026-08-01"), date("2026-08-10"))).toBe(9);
    expect(roundMoney(10.005)).toBe(10.01);
    expect(clampPercent(105.4)).toBe(100);
    expect(clampPercent(-2)).toBe(0);
    expect(clampPercent(Number.NaN)).toBe(0);
    expect(startOfDay(new Date("2026-08-10T18:30:00.000Z")).toISOString()).toBe(
      "2026-08-10T00:00:00.000Z"
    );
    expect(formatINR(123456)).toContain("1,23,456");
  });
});
