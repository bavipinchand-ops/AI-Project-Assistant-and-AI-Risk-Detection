"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { useProject } from "@/components/providers/project-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState, ProjectEmpty } from "@/components/shared/project-states";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest, formatDate, toDateInputValue } from "@/lib/client-api";
import { useProjectResource } from "@/lib/use-project-resource";
import type { SiteReport } from "@/types/buildtrack";

type ReportsResponse = { reports: SiteReport[] };

export default function ReportsPage() {
  const { projectId, loading: projectsLoading } = useProject();
  const { data, loading, error, refresh } = useProjectResource<ReportsResponse>(projectId, "/reports");
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function createReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId) return;
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest(`/api/projects/${projectId}/reports`, {
        method: "POST",
        body: JSON.stringify({
          reportDate: String(form.get("reportDate") || ""),
          workCompleted: String(form.get("workCompleted") || ""),
          workersPresent: Number(form.get("workersPresent") || 0),
          materialsReceived: String(form.get("materialsReceived") || "") || null,
          materialsUsed: String(form.get("materialsUsed") || "") || null,
          problemsEncountered: String(form.get("problemsEncountered") || "") || null,
          safetyObservations: String(form.get("safetyObservations") || "") || null,
          notes: String(form.get("notes") || "") || null,
        }),
      });
      toast.success("Site report submitted");
      setOpen(false);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to submit report");
    } finally {
      setSubmitting(false);
    }
  }

  if (!projectId) return <ProjectEmpty projectsLoading={projectsLoading} />;
  if (loading) return <LoadingState label="Loading reports..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />;

  const reports = data?.reports ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Field reporting"
        title="Site Reports"
        description="Chronological daily logs for work completed, labour, materials, issues, and safety."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              <Plus className="size-4" /> New report
            </DialogTrigger>
            <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Submit daily site report</DialogTitle>
                <DialogDescription>Optimized for quick mobile entry from site.</DialogDescription>
              </DialogHeader>
              <form className="space-y-4" onSubmit={createReport}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2"><Label>Report date</Label><Input name="reportDate" type="date" defaultValue={toDateInputValue(new Date())} required /></div>
                  <div className="space-y-2"><Label>Workers present</Label><Input name="workersPresent" type="number" min="0" defaultValue={0} /></div>
                </div>
                <div className="space-y-2"><Label>Work completed</Label><Textarea name="workCompleted" rows={4} required /></div>
                <div className="space-y-2"><Label>Materials received</Label><Textarea name="materialsReceived" rows={2} /></div>
                <div className="space-y-2"><Label>Materials used</Label><Textarea name="materialsUsed" rows={2} /></div>
                <div className="space-y-2"><Label>Problems encountered</Label><Textarea name="problemsEncountered" rows={2} /></div>
                <div className="space-y-2"><Label>Safety observations</Label><Textarea name="safetyObservations" rows={2} /></div>
                <div className="space-y-2"><Label>Notes</Label><Textarea name="notes" rows={2} /></div>
                <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Submitting..." : "Submit report"}</Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {reports.length === 0 ? <EmptyState title="No site reports yet" /> : null}
      <div className="relative space-y-4 before:absolute before:bottom-0 before:left-4 before:top-0 before:w-px before:bg-slate-200">
        {reports.map((report) => (
          <div key={report.id} className="relative pl-10">
            <span className="absolute left-0 top-5 grid size-8 place-items-center rounded-full bg-teal-700 text-xs font-semibold text-white">
              {new Date(report.reportDate).getDate()}
            </span>
            <Card>
              <CardContent className="p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-semibold text-slate-950">{formatDate(report.reportDate)}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      Submitted by {report.submittedBy?.name ?? "Unknown"} · {report.workersPresent} workers
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                    {report.photos?.length ?? 0} photos
                  </span>
                </div>
                <p className="mt-4 text-sm leading-6 text-slate-700">{report.workCompleted}</p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {[
                    ["Materials received", report.materialsReceived],
                    ["Materials used", report.materialsUsed],
                    ["Problems", report.problemsEncountered],
                    ["Safety", report.safetyObservations],
                  ].filter(([, value]) => Boolean(value)).map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-slate-50 p-3 text-sm">
                      <p className="font-medium text-slate-950">{label}</p>
                      <p className="mt-1 text-slate-600">{value}</p>
                    </div>
                  ))}
                </div>
                {report.notes ? <p className="mt-3 text-sm text-slate-500">{report.notes}</p> : null}
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
