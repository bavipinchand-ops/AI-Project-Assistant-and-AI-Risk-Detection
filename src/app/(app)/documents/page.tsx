"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Download, Trash2, Upload } from "lucide-react";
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
import { apiRequest, formatDate, titleCase } from "@/lib/client-api";
import { useProjectResource } from "@/lib/use-project-resource";
import { DOCUMENT_CATEGORIES, type DocumentItem } from "@/types/buildtrack";

type DocumentsResponse = { documents: DocumentItem[] };

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentsPage() {
  const { projectId, loading: projectsLoading } = useProject();
  const { data, loading, error, refresh } = useProjectResource<DocumentsResponse>(projectId, "/documents");
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function uploadDocument(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId) return;
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest(`/api/projects/${projectId}/documents`, { method: "POST", body: form });
      toast.success("Document uploaded");
      setOpen(false);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to upload document");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteDocument(document: DocumentItem) {
    if (!projectId || !window.confirm(`Delete ${document.name}?`)) return;
    await apiRequest(`/api/projects/${projectId}/documents/${document.id}`, { method: "DELETE" });
    toast.success("Document deleted");
    await refresh();
  }

  if (!projectId) return <ProjectEmpty projectsLoading={projectsLoading} />;
  if (loading) return <LoadingState label="Loading documents..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />;

  const documents = data?.documents ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Files"
        title="Documents"
        description="Upload, download, and retire contracts, drawings, invoices, receipts, and approvals."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              <Upload className="size-4" /> Upload
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Upload document</DialogTitle>
                <DialogDescription>PDFs, images, spreadsheets, and text files are supported by the API.</DialogDescription>
              </DialogHeader>
              <form className="space-y-4" onSubmit={uploadDocument}>
                <div className="space-y-2"><Label>File</Label><Input name="file" type="file" required /></div>
                <div className="space-y-2"><Label>Name</Label><Input name="name" placeholder="Optional display name" /></div>
                <div className="space-y-2"><Label>Category</Label><select name="category" className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">{DOCUMENT_CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></div>
                <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Uploading..." : "Upload document"}</Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {documents.length === 0 ? <EmptyState title="No documents yet" description="Upload key project documents for controlled access." /> : null}
      <div className="grid gap-4">
        {documents.map((document) => (
          <Card key={document.id}>
            <CardContent className="grid gap-4 p-4 md:grid-cols-[1fr_160px_140px_140px] md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-slate-950">{document.name}</h3>
                  <StatusBadge value={document.category} />
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {document.mimeType} · {formatBytes(document.sizeBytes)} · uploaded by {document.uploadedBy?.name ?? "Unknown"}
                </p>
              </div>
              <p className="text-sm text-slate-500">{formatDate(document.createdAt)}</p>
              <Button variant="outline" render={<a href={document.fileUrl} target="_blank" rel="noreferrer" />}>
                <Download className="size-4" /> Download
              </Button>
              <Button variant="destructive" onClick={() => void deleteDocument(document)}>
                <Trash2 className="size-4" /> Delete
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
