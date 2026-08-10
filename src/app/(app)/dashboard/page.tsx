"use client";

import Image from "next/image";
import { Activity, AlertTriangle, CalendarClock, PackageCheck, ShieldCheck } from "lucide-react";
import { useProject } from "@/components/providers/project-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState, ProjectEmpty } from "@/components/shared/project-states";
import { LoadingState } from "@/components/shared/loading-state";
import { Money } from "@/components/shared/money";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/client-api";
import { useProjectResource } from "@/lib/use-project-resource";
import type { Photo } from "@/types/buildtrack";

type Dashboard = {
  project: {
    id: string;
    name: string;
    location: string;
    projectType: string;
    status: string;
    expectedCompletionDate: string;
  };
  progress: number;
  budgetSummary: {
    totalBudget: number;
    actualSpend: number;
    committed: number;
    remaining: number;
    variance: number;
    pendingExpenses: number;
    boqEstimated: number;
    boqActual: number;
    boqVariance: number;
  };
  schedule: {
    plannedCompletion: string;
    projectedCompletion: string;
    daysAheadBehind: number;
    delayedTasks: { id: string; name: string; dueDate: string; status: string; completionPercent: number }[];
  };
  procurement: {
    pendingRequests: number;
    pendingDeliveries: number;
    delayedMaterials: { id: string; materialName: string; requiredDate: string; status: string }[];
  };
  issues: { open: number; critical: number; overdue: number };
  approvals: { pending: number; approved: number; rejected: number };
  health: { score: number; status: string; reasons: string[] };
  upcomingMilestones: {
    id: string;
    name: string;
    targetDate: string;
    status: string;
    completionPercent: number;
  }[];
  recentPhotos: Photo[];
  recentActivity: {
    id: string;
    type: string;
    message: string;
    createdAt: string;
    actor?: { name: string } | null;
  }[];
};

type DashboardResponse = { dashboard: Dashboard };

function MetricCard({
  title,
  value,
  helper,
}: {
  title: string;
  value: React.ReactNode;
  helper?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-slate-500">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold text-slate-950">{value}</div>
        {helper ? <p className="mt-1 text-xs text-slate-500">{helper}</p> : null}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { projectId, loading: projectsLoading } = useProject();
  const { data, loading, error, refresh } = useProjectResource<DashboardResponse>(
    projectId,
    "/dashboard"
  );

  if (!projectId) return <ProjectEmpty projectsLoading={projectsLoading} />;
  if (loading) return <LoadingState label="Loading dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />;
  if (!data?.dashboard) {
    return <EmptyState title="Dashboard unavailable" description="No dashboard data was returned." />;
  }

  const dashboard = data.dashboard;
  const scheduleDelta = dashboard.schedule.daysAheadBehind;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Project health dashboard"
        title={dashboard.project.name}
        description={`${dashboard.project.projectType} · ${dashboard.project.location}`}
        actions={<StatusBadge value={dashboard.health.status} />}
      />

      <Card className="overflow-hidden">
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[1fr_340px]">
          <div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-500">Overall progress</p>
                <p className="mt-1 text-4xl font-semibold text-slate-950">{dashboard.progress}%</p>
              </div>
              <div className="rounded-2xl bg-teal-50 p-4 text-teal-800">
                <ShieldCheck className="size-8" />
              </div>
            </div>
            <div className="mt-5 h-3 rounded-full bg-slate-100">
              <div
                className="h-3 rounded-full bg-teal-600"
                style={{ width: `${dashboard.progress}%` }}
              />
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {dashboard.health.reasons.map((reason) => (
                <div key={reason} className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                  {reason}
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-950 p-5 text-white">
            <p className="text-sm text-slate-300">Projected completion</p>
            <p className="mt-1 font-heading text-2xl font-semibold">
              {formatDate(dashboard.schedule.projectedCompletion)}
            </p>
            <p className="mt-4 text-sm text-slate-300">
              Planned: {formatDate(dashboard.schedule.plannedCompletion)}
            </p>
            <p className="mt-2 text-sm font-medium text-teal-200">
              {scheduleDelta <= 0
                ? `${Math.abs(scheduleDelta)} day(s) ahead`
                : `${scheduleDelta} day(s) behind`}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard title="Total budget" value={<Money value={dashboard.budgetSummary.totalBudget} />} />
        <MetricCard title="Spent" value={<Money value={dashboard.budgetSummary.actualSpend} />} />
        <MetricCard title="Committed" value={<Money value={dashboard.budgetSummary.committed} />} />
        <MetricCard title="Remaining" value={<Money value={dashboard.budgetSummary.remaining} />} />
        <MetricCard title="Variance" value={<Money value={dashboard.budgetSummary.variance} />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="size-5 text-teal-700" /> Delayed tasks
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {dashboard.schedule.delayedTasks.length === 0 ? (
              <p className="text-sm text-slate-500">No delayed tasks.</p>
            ) : (
              dashboard.schedule.delayedTasks.map((task) => (
                <div key={task.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-slate-950">{task.name}</p>
                    <StatusBadge value={task.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Due {formatDate(task.dueDate)} · {task.completionPercent}% complete
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PackageCheck className="size-5 text-teal-700" /> Procurement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4 grid grid-cols-2 gap-3">
              <MetricCard title="Pending requests" value={dashboard.procurement.pendingRequests} />
              <MetricCard title="Pending deliveries" value={dashboard.procurement.pendingDeliveries} />
            </div>
            <div className="space-y-3">
              {dashboard.procurement.delayedMaterials.length === 0 ? (
                <p className="text-sm text-slate-500">No delayed materials.</p>
              ) : (
                dashboard.procurement.delayedMaterials.map((material) => (
                  <div key={material.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                    <div>
                      <p className="font-medium text-slate-950">{material.materialName}</p>
                      <p className="text-xs text-slate-500">Required {formatDate(material.requiredDate)}</p>
                    </div>
                    <StatusBadge value={material.status} />
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-teal-700" /> Issues & approvals
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <MetricCard title="Open issues" value={dashboard.issues.open} helper={`${dashboard.issues.critical} critical`} />
            <MetricCard title="Overdue issues" value={dashboard.issues.overdue} />
            <MetricCard title="Pending approvals" value={dashboard.approvals.pending} helper={`${dashboard.approvals.approved} approved · ${dashboard.approvals.rejected} rejected`} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming milestones</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {dashboard.upcomingMilestones.length === 0 ? (
              <p className="text-sm text-slate-500">No upcoming milestones.</p>
            ) : (
              dashboard.upcomingMilestones.map((milestone) => (
                <div key={milestone.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium text-slate-950">{milestone.name}</p>
                    <StatusBadge value={milestone.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(milestone.targetDate)} · {milestone.completionPercent}% complete
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent>
            {dashboard.recentActivity.length === 0 ? (
              <p className="text-sm text-slate-500">No activity yet.</p>
            ) : (
              <div className="space-y-4">
                {dashboard.recentActivity.slice(0, 8).map((item) => (
                  <div key={item.id} className="flex gap-3">
                    <span className="mt-1 grid size-8 place-items-center rounded-full bg-teal-50 text-teal-700">
                      <Activity className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-950">{item.message}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.actor?.name ?? "System"} · {formatDate(item.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent photos</CardTitle>
        </CardHeader>
        <CardContent>
          {dashboard.recentPhotos.length === 0 ? (
            <EmptyState title="No photos yet" description="Upload site photos from the Photos module." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              {dashboard.recentPhotos.map((photo) => (
                <div key={photo.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                  <div className="relative aspect-[4/3]">
                    <Image src={photo.fileUrl} alt={photo.caption || "Site photo"} fill unoptimized className="object-cover" />
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-medium text-slate-950">{photo.caption || photo.category}</p>
                    <p className="text-xs text-slate-500">{formatDate(photo.takenAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
