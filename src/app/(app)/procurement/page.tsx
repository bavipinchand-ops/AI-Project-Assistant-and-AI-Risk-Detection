"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest, formatDate, titleCase } from "@/lib/client-api";
import { useProjectResource } from "@/lib/use-project-resource";
import { MATERIAL_STATUSES, PRIORITIES, type MaterialRequest } from "@/types/buildtrack";

type MaterialsResponse = { requests: MaterialRequest[] };

export default function ProcurementPage() {
  const { projectId, loading: projectsLoading } = useProject();
  const { data, loading, error, refresh } = useProjectResource<MaterialsResponse>(projectId, "/materials");
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function createRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId) return;
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest(`/api/projects/${projectId}/materials`, {
        method: "POST",
        body: JSON.stringify({
          materialName: String(form.get("materialName") || ""),
          quantity: Number(form.get("quantity") || 0),
          unit: String(form.get("unit") || "") || null,
          requiredDate: String(form.get("requiredDate") || ""),
          priority: String(form.get("priority") || "MEDIUM"),
          status: String(form.get("status") || "REQUESTED"),
          estimatedCost: form.get("estimatedCost") ? Number(form.get("estimatedCost")) : null,
          notes: String(form.get("notes") || "") || null,
        }),
      });
      toast.success("Material request created");
      setOpen(false);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to create request");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(requestId: string, status: string) {
    if (!projectId) return;
    await apiRequest(`/api/projects/${projectId}/materials/${requestId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    toast.success("Material status updated");
    await refresh();
  }

  if (!projectId) return <ProjectEmpty projectsLoading={projectsLoading} />;
  if (loading) return <LoadingState label="Loading procurement..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />;

  const requests = data?.requests ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Supply chain"
        title="Procurement"
        description="Request materials, monitor delayed deliveries, and update procurement status."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              <Plus className="size-4" /> New request
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create material request</DialogTitle>
                <DialogDescription>Requested items generate approvals when needed.</DialogDescription>
              </DialogHeader>
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={createRequest}>
                <div className="space-y-2 sm:col-span-2"><Label>Material</Label><Input name="materialName" required /></div>
                <div className="space-y-2"><Label>Quantity</Label><Input name="quantity" type="number" min="0.01" step="0.01" required /></div>
                <div className="space-y-2"><Label>Unit</Label><Input name="unit" placeholder="bags, kg, cft" /></div>
                <div className="space-y-2"><Label>Required date</Label><Input name="requiredDate" type="date" required /></div>
                <div className="space-y-2"><Label>Estimated cost</Label><Input name="estimatedCost" type="number" min="0" /></div>
                <div className="space-y-2"><Label>Priority</Label><select name="priority" className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">{PRIORITIES.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}</select></div>
                <div className="space-y-2"><Label>Status</Label><select name="status" className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">{MATERIAL_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></div>
                <div className="space-y-2 sm:col-span-2"><Label>Notes</Label><Textarea name="notes" /></div>
                <div className="sm:col-span-2"><Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Creating..." : "Create request"}</Button></div>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {requests.length === 0 ? <EmptyState title="No material requests" description="Create a request to start procurement tracking." /> : null}
      <div className="grid gap-4">
        {requests.map((request) => (
          <Card key={request.id}>
            <CardContent className="grid gap-4 p-4 lg:grid-cols-[1.2fr_0.7fr_0.8fr_1fr_1.2fr] lg:items-center">
              <div>
                <p className="font-semibold text-slate-950">{request.materialName}</p>
                <p className="mt-1 text-sm text-slate-500">{request.quantity} {request.unit || ""} · requested by {request.requestedBy?.name ?? "Unknown"}</p>
                {request.notes ? <p className="mt-2 text-sm text-slate-600">{request.notes}</p> : null}
              </div>
              <div><p className="text-xs text-slate-500">Required</p><p className="font-medium">{formatDate(request.requiredDate)}</p></div>
              <div><p className="text-xs text-slate-500">Cost</p><p className="font-medium"><Money value={request.estimatedCost ?? 0} /></p></div>
              <div className="flex flex-wrap gap-2"><StatusBadge value={request.priority} /><StatusBadge value={request.status} /></div>
              <select
                value={request.status}
                onChange={(event) => void updateStatus(request.id, event.target.value)}
                className="h-10 rounded-lg border border-input bg-white px-3 text-sm"
              >
                {MATERIAL_STATUSES.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
              </select>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
