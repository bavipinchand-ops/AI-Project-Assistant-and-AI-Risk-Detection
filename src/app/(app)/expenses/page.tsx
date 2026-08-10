"use client";

import { useMemo, useState } from "react";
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
import { toNumber } from "@/lib/calculations";
import { useProjectResource } from "@/lib/use-project-resource";
import { EXPENSE_CATEGORIES, EXPENSE_STATUSES, type Expense } from "@/types/buildtrack";

type ExpensesResponse = { expenses: Expense[] };

export default function ExpensesPage() {
  const { projectId, loading: projectsLoading } = useProject();
  const { data, loading, error, refresh } = useProjectResource<ExpensesResponse>(projectId, "/expenses");
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const expenses = useMemo(() => data?.expenses ?? [], [data?.expenses]);

  const totals = useMemo(() => ({
    approved: expenses.filter((e) => e.status === "APPROVED").reduce((sum, e) => sum + toNumber(e.amount), 0),
    pending: expenses.filter((e) => e.status === "PENDING_APPROVAL").reduce((sum, e) => sum + toNumber(e.amount), 0),
    all: expenses.reduce((sum, e) => sum + toNumber(e.amount), 0),
  }), [expenses]);

  async function submitExpense(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId) return;
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest(`/api/projects/${projectId}/expenses`, {
        method: "POST",
        body: JSON.stringify({
          title: String(form.get("title") || ""),
          category: String(form.get("category") || "OTHER"),
          amount: Number(form.get("amount") || 0),
          expenseDate: String(form.get("expenseDate") || ""),
          vendor: String(form.get("vendor") || "") || null,
          description: String(form.get("description") || "") || null,
          status: String(form.get("status") || "PENDING_APPROVAL"),
        }),
      });
      toast.success("Expense submitted");
      setOpen(false);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to submit expense");
    } finally {
      setSubmitting(false);
    }
  }

  if (!projectId) return <ProjectEmpty projectsLoading={projectsLoading} />;
  if (loading) return <LoadingState label="Loading expenses..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cost control"
        title="Expenses"
        description="Submit bills, track approval status, and monitor approved spend in INR."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              <Plus className="size-4" /> Submit expense
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Submit expense</DialogTitle>
                <DialogDescription>Use pending approval for homeowner/PM review.</DialogDescription>
              </DialogHeader>
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={submitExpense}>
                <div className="space-y-2 sm:col-span-2"><Label>Title</Label><Input name="title" required /></div>
                <div className="space-y-2"><Label>Category</Label><select name="category" className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></div>
                <div className="space-y-2"><Label>Amount</Label><Input name="amount" type="number" min="0.01" step="0.01" required /></div>
                <div className="space-y-2"><Label>Expense date</Label><Input name="expenseDate" type="date" required /></div>
                <div className="space-y-2"><Label>Vendor</Label><Input name="vendor" /></div>
                <div className="space-y-2 sm:col-span-2"><Label>Status</Label><select name="status" defaultValue="PENDING_APPROVAL" className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">{EXPENSE_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></div>
                <div className="space-y-2 sm:col-span-2"><Label>Description</Label><Textarea name="description" /></div>
                <div className="sm:col-span-2"><Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Submitting..." : "Submit expense"}</Button></div>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Approved</p><p className="mt-1 text-2xl font-semibold"><Money value={totals.approved} /></p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Pending approval</p><p className="mt-1 text-2xl font-semibold"><Money value={totals.pending} /></p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-slate-500">All submitted</p><p className="mt-1 text-2xl font-semibold"><Money value={totals.all} /></p></CardContent></Card>
      </div>

      {expenses.length === 0 ? <EmptyState title="No expenses submitted" /> : null}
      <div className="grid gap-4">
        {expenses.map((expense) => (
          <Card key={expense.id}>
            <CardContent className="grid gap-4 p-4 lg:grid-cols-[1fr_160px_160px_180px] lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-slate-950">{expense.title}</h3>
                  <StatusBadge value={expense.category} />
                  <StatusBadge value={expense.status} />
                </div>
                <p className="mt-1 text-sm text-slate-500">{expense.vendor || "No vendor"} · submitted by {expense.submittedBy?.name ?? "Unknown"}</p>
                {expense.description ? <p className="mt-2 text-sm text-slate-600">{expense.description}</p> : null}
              </div>
              <div><p className="text-xs text-slate-500">Amount</p><p className="font-semibold"><Money value={expense.amount} /></p></div>
              <div><p className="text-xs text-slate-500">Date</p><p className="font-medium">{formatDate(expense.expenseDate)}</p></div>
              <div className="text-sm text-slate-500">{titleCase(expense.status)}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
