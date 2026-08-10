"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus } from "lucide-react";
import { useProject } from "@/components/providers/project-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState, ProjectEmpty } from "@/components/shared/project-states";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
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
import { apiRequest, formatDate, titleCase, toDateInputValue } from "@/lib/client-api";
import { useProjectResource } from "@/lib/use-project-resource";
import { ISSUE_SEVERITIES, ISSUE_STATUSES, type Issue } from "@/types/buildtrack";

type IssuesResponse = { issues: Issue[] };

function IssueForm({
  issue,
  onSubmit,
  submitting,
}: {
  issue?: Issue;
  onSubmit: (payload: Record<string, string | null>) => Promise<void>;
  submitting: boolean;
}) {
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await onSubmit({
      title: String(form.get("title") || ""),
      description: String(form.get("description") || ""),
      location: String(form.get("location") || "") || null,
      category: String(form.get("category") || "") || null,
      severity: String(form.get("severity") || "MEDIUM"),
      status: String(form.get("status") || "OPEN"),
      dueDate: String(form.get("dueDate") || "") || null,
      resolution: String(form.get("resolution") || "") || null,
    });
  }

  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
      <div className="space-y-2 sm:col-span-2"><Label>Title</Label><Input name="title" defaultValue={issue?.title} required /></div>
      <div className="space-y-2 sm:col-span-2"><Label>Description</Label><Textarea name="description" defaultValue={issue?.description} required /></div>
      <div className="space-y-2"><Label>Location</Label><Input name="location" defaultValue={issue?.location ?? ""} /></div>
      <div className="space-y-2"><Label>Category</Label><Input name="category" defaultValue={issue?.category ?? ""} /></div>
      <div className="space-y-2"><Label>Severity</Label><select name="severity" defaultValue={issue?.severity ?? "MEDIUM"} className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">{ISSUE_SEVERITIES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></div>
      <div className="space-y-2"><Label>Status</Label><select name="status" defaultValue={issue?.status ?? "OPEN"} className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">{ISSUE_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></div>
      <div className="space-y-2 sm:col-span-2"><Label>Due date</Label><Input name="dueDate" type="date" defaultValue={toDateInputValue(issue?.dueDate)} /></div>
      <div className="space-y-2 sm:col-span-2"><Label>Resolution</Label><Textarea name="resolution" defaultValue={issue?.resolution ?? ""} /></div>
      <div className="sm:col-span-2"><Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Saving..." : "Save issue"}</Button></div>
    </form>
  );
}

export default function IssuesPage() {
  const { projectId, loading: projectsLoading } = useProject();
  const { data, loading, error, refresh } = useProjectResource<IssuesResponse>(projectId, "/issues");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Issue | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function saveIssue(payload: Record<string, string | null>) {
    if (!projectId) return;
    setSubmitting(true);
    try {
      await apiRequest(`/api/projects/${projectId}/issues${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      toast.success(editing ? "Issue updated" : "Issue created");
      setOpen(false);
      setEditing(null);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to save issue");
    } finally {
      setSubmitting(false);
    }
  }

  if (!projectId) return <ProjectEmpty projectsLoading={projectsLoading} />;
  if (loading) return <LoadingState label="Loading issues..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />;

  const issues = data?.issues ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quality & blockers"
        title="Issues"
        description="Capture defects, site blockers, safety observations, and recovery notes."
        actions={
          <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setEditing(null); }}>
            <DialogTrigger render={<Button />}>
              <Plus className="size-4" /> New issue
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editing ? "Edit issue" : "Create issue"}</DialogTitle>
                <DialogDescription>Log field issues with severity and due date.</DialogDescription>
              </DialogHeader>
              <IssueForm issue={editing ?? undefined} onSubmit={saveIssue} submitting={submitting} />
            </DialogContent>
          </Dialog>
        }
      />

      {issues.length === 0 ? <EmptyState title="No issues logged" /> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {issues.map((issue) => (
          <Card key={issue.id}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-950">{issue.title}</h3>
                    <StatusBadge value={issue.severity} />
                    <StatusBadge value={issue.status} />
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{issue.description}</p>
                </div>
                <Button size="icon-sm" variant="outline" onClick={() => { setEditing(issue); setOpen(true); }}>
                  <Pencil className="size-3.5" />
                </Button>
              </div>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Location</p><p className="font-medium">{issue.location || "Not set"}</p></div>
                <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Due</p><p className="font-medium">{formatDate(issue.dueDate)}</p></div>
                <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Assignee</p><p className="font-medium">{issue.assignedTo?.name ?? "Unassigned"}</p></div>
              </div>
              {issue.resolution ? (
                <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm text-teal-900">
                  <p className="font-medium">Resolution</p>
                  <p className="mt-1">{issue.resolution}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
