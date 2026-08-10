import {
  calcBoqEstimatedAmount,
  calcBoqVariance,
  calcBudgetVariance,
  calcProjectCompletion,
  calcProjectHealth,
  calcRemainingBudget,
  daysBetween,
  isDelayedMaterial,
  isDelayedTask,
  isOverdueIssue,
  toNumber,
} from "@/lib/calculations";
import { prisma } from "@/lib/db";

export async function getDashboardData(projectId: string) {
  const today = new Date();

  const project = await prisma.project.findFirst({
    where: { id: projectId, deletedAt: null },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      contractor: { select: { id: true, name: true, email: true } },
      projectManager: { select: { id: true, name: true, email: true } },
    },
  });
  if (!project) return null;

  const [
    tasks,
    milestones,
    boqItems,
    materialRequests,
    expenses,
    issues,
    approvals,
    photos,
    activities,
  ] = await Promise.all([
    prisma.task.findMany({ where: { projectId, deletedAt: null } }),
    prisma.milestone.findMany({
      where: { projectId, deletedAt: null },
      orderBy: { targetDate: "asc" },
    }),
    prisma.boqItem.findMany({ where: { projectId, deletedAt: null } }),
    prisma.materialRequest.findMany({ where: { projectId, deletedAt: null } }),
    prisma.expense.findMany({ where: { projectId, deletedAt: null } }),
    prisma.issue.findMany({ where: { projectId, deletedAt: null } }),
    prisma.approval.findMany({ where: { projectId } }),
    prisma.photo.findMany({
      where: { projectId, deletedAt: null },
      orderBy: { takenAt: "desc" },
      take: 8,
      include: { uploadedBy: { select: { name: true } } },
    }),
    prisma.activity.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { actor: { select: { name: true } } },
    }),
  ]);

  // Sync delayed material statuses for accurate dashboard
  for (const mr of materialRequests) {
    if (
      isDelayedMaterial({ today, requiredDate: mr.requiredDate, status: mr.status }) &&
      mr.status !== "DELAYED"
    ) {
      mr.status = "DELAYED";
      await prisma.materialRequest.update({
        where: { id: mr.id },
        data: { status: "DELAYED" },
      });
    }
  }

  const progress = calcProjectCompletion(tasks.map((t) => t.completionPercent));

  const approvedExpenses = expenses.filter((e) => e.status === "APPROVED");
  const pendingExpenses = expenses.filter((e) => e.status === "PENDING_APPROVAL");
  const actualSpend = approvedExpenses.reduce((s, e) => s + toNumber(e.amount), 0);
  const pendingExpenseAmount = pendingExpenses.reduce((s, e) => s + toNumber(e.amount), 0);
  const budget = toNumber(project.budget);
  const remaining = calcRemainingBudget(budget, actualSpend);
  const variance = calcBudgetVariance(budget, actualSpend);

  const committed = materialRequests
    .filter((m) =>
      ["APPROVED", "ORDERED", "PARTIALLY_DELIVERED", "DELAYED"].includes(m.status)
    )
    .reduce((s, m) => s + toNumber(m.estimatedCost || 0), 0);

  const delayedTasks = tasks.filter((t) =>
    isDelayedTask({ today, dueDate: t.dueDate, status: t.status })
  );
  const delayedMaterials = materialRequests.filter((m) =>
    isDelayedMaterial({ today, requiredDate: m.requiredDate, status: m.status })
  );

  const openIssues = issues.filter((i) => !["CLOSED", "RESOLVED"].includes(i.status));
  const criticalIssues = openIssues.filter((i) => i.severity === "CRITICAL");
  const overdueIssues = issues.filter((i) =>
    isOverdueIssue({ today, dueDate: i.dueDate, status: i.status })
  );

  const pendingApprovals = approvals.filter((a) => a.status === "PENDING");
  const approvedCount = approvals.filter((a) => a.status === "APPROVED").length;
  const rejectedCount = approvals.filter((a) => a.status === "REJECTED").length;

  const boqEstimated = boqItems.reduce((s, i) => s + toNumber(i.estimatedAmount), 0);
  const boqActual = boqItems.reduce((s, i) => s + toNumber(i.actualAmount), 0);

  // Projected completion: if progress > 0, extrapolate from elapsed days
  const start = project.startDate;
  const planned = project.expectedCompletionDate;
  const elapsedDays = Math.max(1, daysBetween(start, today));
  const plannedDuration = Math.max(1, daysBetween(start, planned));
  const projectedDuration =
    progress > 0 ? Math.round((elapsedDays / progress) * 100) : plannedDuration;
  const projectedCompletion = new Date(start);
  projectedCompletion.setUTCDate(projectedCompletion.getUTCDate() + projectedDuration);
  const scheduleDeltaDays = daysBetween(planned, projectedCompletion);

  const health = calcProjectHealth({
    delayedTasks: delayedTasks.length,
    budget,
    actualSpend,
    delayedMaterials: delayedMaterials.length,
    criticalOpenIssues: criticalIssues.length,
    overdueIssues: overdueIssues.length,
  });

  const upcomingMilestones = milestones
    .filter((m) => m.status !== "COMPLETED")
    .slice(0, 5);

  return {
    project: {
      id: project.id,
      name: project.name,
      location: project.location,
      projectType: project.projectType,
      status: project.status,
      budget,
      startDate: project.startDate,
      expectedCompletionDate: project.expectedCompletionDate,
      owner: project.owner,
      contractor: project.contractor,
      projectManager: project.projectManager,
    },
    progress,
    budgetSummary: {
      totalBudget: budget,
      actualSpend,
      committed,
      remaining,
      variance,
      pendingExpenses: pendingExpenseAmount,
      boqEstimated,
      boqActual,
      boqVariance: calcBoqVariance(boqActual, boqEstimated),
    },
    schedule: {
      plannedCompletion: planned,
      projectedCompletion,
      daysAheadBehind: scheduleDeltaDays,
      delayedTasks: delayedTasks.map((t) => ({
        id: t.id,
        name: t.name,
        dueDate: t.dueDate,
        status: t.status,
        completionPercent: t.completionPercent,
      })),
    },
    procurement: {
      pendingRequests: materialRequests.filter((m) => m.status === "REQUESTED").length,
      pendingDeliveries: materialRequests.filter((m) =>
        ["APPROVED", "ORDERED", "PARTIALLY_DELIVERED", "DELAYED"].includes(m.status)
      ).length,
      delayedMaterials: delayedMaterials.map((m) => ({
        id: m.id,
        materialName: m.materialName,
        requiredDate: m.requiredDate,
        status: m.status,
      })),
    },
    issues: {
      open: openIssues.length,
      critical: criticalIssues.length,
      overdue: overdueIssues.length,
    },
    approvals: {
      pending: pendingApprovals.length,
      approved: approvedCount,
      rejected: rejectedCount,
    },
    health,
    upcomingMilestones,
    recentPhotos: photos,
    recentActivity: activities,
  };
}

export { calcBoqEstimatedAmount, calcBoqVariance };
