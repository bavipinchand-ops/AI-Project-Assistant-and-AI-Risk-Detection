"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { useProject } from "@/components/providers/project-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState, ProjectEmpty } from "@/components/shared/project-states";
import { LoadingState } from "@/components/shared/loading-state";
import { Money } from "@/components/shared/money";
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
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest, formatDate, titleCase } from "@/lib/client-api";
import { useProjectResource } from "@/lib/use-project-resource";
import type { Approval } from "@/types/buildtrack";

type ApprovalsResponse = { approvals: Approval[] };

export default function ApprovalsPage() {
  const { projectId, loading: projectsLoading } = useProject();
  const { data, loading, error, refresh } = useProjectResource<ApprovalsResponse>(projectId, "/approvals");
  const [decision, setDecision] = useState<{ approval: Approval; status: "APPROVED" | "REJECTED" } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submitDecision(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId || !decision) return;
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest(`/api/projects/${projectId}/approvals/${decision.approval.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: decision.status,
          comment: String(form.get("comment") || "") || null,
        }),
      });
      toast.success(`Approval ${decision.status.toLowerCase()}`);
      setDecision(null);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to decide approval");
    } finally {
      setSubmitting(false);
    }
  }

  if (!projectId) return <ProjectEmpty projectsLoading={projectsLoading} />;
  if (loading) return <LoadingState label="Loading approvals..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />;

  const approvals = data?.approvals ?? [];
  const pending = approvals.filter((approval) => approval.status === "PENDING");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Decision queue"
        title="Approvals"
        description="Review material requests, expenses, and change requests. Homeowners can approve or reject with comments."
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Pending</p><p className="mt-1 text-3xl font-semibold">{pending.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Approved</p><p className="mt-1 text-3xl font-semibold">{approvals.filter((a) => a.status === "APPROVED").length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Rejected</p><p className="mt-1 text-3xl font-semibold">{approvals.filter((a) => a.status === "REJECTED").length}</p></CardContent></Card>
      </div>

      {approvals.length === 0 ? <EmptyState title="No approvals yet" /> : null}
      <div className="grid gap-4">
        {approvals.map((approval) => (
          <Card key={approval.id} className={approval.status === "PENDING" ? "border-amber-200" : undefined}>
            <CardContent className="grid gap-4 p-4 lg:grid-cols-[1fr_180px_170px_190px] lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-slate-950">{approval.title}</h3>
                  <StatusBadge value={approval.status} />
                </div>
                <p className="mt-1 text-sm text-slate-500">{titleCase(approval.type)} · requested by {approval.requestedBy?.name ?? "Unknown"} · {formatDate(approval.createdAt)}</p>
                {approval.description ? <p className="mt-2 text-sm text-slate-600">{approval.description}</p> : null}
                {approval.comment ? <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Comment: {approval.comment}</p> : null}
              </div>
              <div><p className="text-xs text-slate-500">Amount</p><p className="font-semibold"><Money value={approval.amount ?? 0} /></p></div>
              <div><p className="text-xs text-slate-500">Decided by</p><p className="font-medium">{approval.decidedBy?.name ?? "Pending"}</p></div>
              {approval.status === "PENDING" ? (
                <div className="flex gap-2">
                  <Button onClick={() => setDecision({ approval, status: "APPROVED" })}><Check className="size-4" /> Approve</Button>
                  <Button variant="destructive" onClick={() => setDecision({ approval, status: "REJECTED" })}><X className="size-4" /> Reject</Button>
                </div>
              ) : (
                <p className="text-sm text-slate-500">Decided {formatDate(approval.decidedAt)}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={Boolean(decision)} onOpenChange={(open) => !open && setDecision(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{decision?.status === "APPROVED" ? "Approve request" : "Reject request"}</DialogTitle>
            <DialogDescription>Add an optional comment for the requester.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={submitDecision}>
            <div className="space-y-2">
              <Label>Comment</Label>
              <Textarea name="comment" placeholder="Decision note" />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit decision"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
