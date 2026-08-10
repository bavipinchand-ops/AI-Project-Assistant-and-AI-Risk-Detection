"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import { useProject } from "@/components/providers/project-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState, ProjectEmpty } from "@/components/shared/project-states";
import { LoadingState } from "@/components/shared/loading-state";
import { Money } from "@/components/shared/money";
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
import { apiRequest, titleCase } from "@/lib/client-api";
import { toNumber } from "@/lib/calculations";
import { BOQ_CATEGORIES, type BoqItem } from "@/types/buildtrack";

type BoqResponse = { items: BoqItem[] };

function BoqForm({
  item,
  onSubmit,
  submitting,
}: {
  item?: BoqItem;
  onSubmit: (payload: Record<string, string | number>) => Promise<void>;
  submitting: boolean;
}) {
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await onSubmit({
      item: String(form.get("item") || ""),
      category: String(form.get("category") || "CIVIL"),
      unit: String(form.get("unit") || ""),
      quantity: Number(form.get("quantity") || 0),
      estimatedRate: Number(form.get("estimatedRate") || 0),
      actualAmount: Number(form.get("actualAmount") || 0),
    });
  }

  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
      <div className="space-y-2 sm:col-span-2">
        <Label>Item</Label>
        <Input name="item" defaultValue={item?.item} required />
      </div>
      <div className="space-y-2">
        <Label>Category</Label>
        <select name="category" defaultValue={item?.category ?? "CIVIL"} className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">
          {BOQ_CATEGORIES.map((category) => <option key={category} value={category}>{titleCase(category)}</option>)}
        </select>
      </div>
      <div className="space-y-2">
        <Label>Unit</Label>
        <Input name="unit" defaultValue={item?.unit} required />
      </div>
      <div className="space-y-2">
        <Label>Quantity</Label>
        <Input name="quantity" type="number" min="0.01" step="0.01" defaultValue={item ? toNumber(item.quantity) : undefined} required />
      </div>
      <div className="space-y-2">
        <Label>Estimated rate</Label>
        <Input name="estimatedRate" type="number" min="0" step="0.01" defaultValue={item ? toNumber(item.estimatedRate) : undefined} required />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label>Actual amount</Label>
        <Input name="actualAmount" type="number" min="0" step="0.01" defaultValue={item ? toNumber(item.actualAmount) : 0} />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Saving..." : "Save BOQ item"}</Button>
      </div>
    </form>
  );
}

export default function BoqPage() {
  const { projectId, loading: projectsLoading } = useProject();
  const [items, setItems] = useState<BoqItem[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BoqItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totals = useMemo(() => ({
    estimated: items.reduce((sum, item) => sum + toNumber(item.estimatedAmount), 0),
    actual: items.reduce((sum, item) => sum + toNumber(item.actualAmount), 0),
    variance: items.reduce((sum, item) => sum + toNumber(item.variance), 0),
  }), [items]);

  const loadItems = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (category) params.set("category", category);
      const data = await apiRequest<BoqResponse>(`/api/projects/${projectId}/boq?${params.toString()}`);
      setItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load BOQ");
    } finally {
      setLoading(false);
    }
  }, [category, projectId, search]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  async function saveItem(payload: Record<string, string | number>) {
    if (!projectId) return;
    setSubmitting(true);
    try {
      await apiRequest(`/api/projects/${projectId}/boq${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      toast.success(editing ? "BOQ item updated" : "BOQ item added");
      setOpen(false);
      setEditing(null);
      await loadItems();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to save BOQ item");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteItem(item: BoqItem) {
    if (!projectId || !window.confirm(`Delete ${item.item}?`)) return;
    await apiRequest(`/api/projects/${projectId}/boq/${item.id}`, { method: "DELETE" });
    toast.success("BOQ item deleted");
    await loadItems();
  }

  if (!projectId) return <ProjectEmpty projectsLoading={projectsLoading} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Budget control"
        title="BOQ & Budget"
        description="Track estimated rates, actual spend, and item-level variance."
        actions={
          <>
            <Button variant="outline" onClick={() => window.open(`/api/projects/${projectId}/boq/export`, "_blank")}>
              <Download className="size-4" /> Export CSV
            </Button>
            <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setEditing(null); }}>
              <DialogTrigger render={<Button />}>
                <Plus className="size-4" /> Add item
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle>{editing ? "Edit BOQ item" : "Add BOQ item"}</DialogTitle>
                  <DialogDescription>Amounts are recalculated by the API.</DialogDescription>
                </DialogHeader>
                <BoqForm item={editing ?? undefined} onSubmit={saveItem} submitting={submitting} />
              </DialogContent>
            </Dialog>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Estimated</p><p className="mt-1 text-2xl font-semibold"><Money value={totals.estimated} /></p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Actual</p><p className="mt-1 text-2xl font-semibold"><Money value={totals.actual} /></p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Variance</p><p className="mt-1 text-2xl font-semibold"><Money value={totals.variance} /></p></CardContent></Card>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
          <Input placeholder="Search BOQ items" value={search} onChange={(event) => setSearch(event.target.value)} />
          <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 rounded-lg border border-input bg-white px-3 text-sm">
            <option value="">All categories</option>
            {BOQ_CATEGORIES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </select>
        </CardContent>
      </Card>

      {loading ? <LoadingState label="Loading BOQ..." /> : null}
      {error ? <ErrorState message={error} onRetry={() => void loadItems()} /> : null}
      {!loading && !error && items.length === 0 ? <EmptyState title="No BOQ items found" /> : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="hidden grid-cols-[1.5fr_1fr_0.7fr_0.8fr_1fr_1fr_1fr_96px] gap-3 border-b bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
          <span>Item</span><span>Category</span><span>Qty</span><span>Rate</span><span>Estimated</span><span>Actual</span><span>Variance</span><span />
        </div>
        {items.map((item) => (
          <div key={item.id} className="grid gap-3 border-b px-4 py-4 text-sm last:border-b-0 md:grid-cols-[1.5fr_1fr_0.7fr_0.8fr_1fr_1fr_1fr_96px] md:items-center">
            <div><p className="font-medium text-slate-950">{item.item}</p><p className="text-xs text-slate-500 md:hidden">{titleCase(item.category)}</p></div>
            <span className="hidden md:block">{titleCase(item.category)}</span>
            <span>{toNumber(item.quantity)} {item.unit}</span>
            <Money value={item.estimatedRate} />
            <Money value={item.estimatedAmount} />
            <Money value={item.actualAmount} />
            <Money value={item.variance} />
            <div className="flex gap-1">
              <Button size="icon-sm" variant="outline" onClick={() => { setEditing(item); setOpen(true); }}><Pencil className="size-3.5" /></Button>
              <Button size="icon-sm" variant="destructive" onClick={() => void deleteItem(item)}><Trash2 className="size-3.5" /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
