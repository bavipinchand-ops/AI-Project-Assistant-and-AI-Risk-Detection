"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Upload } from "lucide-react";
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
import { apiRequest, formatDate, titleCase } from "@/lib/client-api";
import { PHOTO_CATEGORIES, type Photo } from "@/types/buildtrack";

type PhotosResponse = { photos: Photo[] };

export default function PhotosPage() {
  const { projectId, loading: projectsLoading } = useProject();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [category, setCategory] = useState("");
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadPhotos = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      if (date) params.set("date", date);
      const data = await apiRequest<PhotosResponse>(`/api/projects/${projectId}/photos?${params.toString()}`);
      setPhotos(data.photos);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load photos");
    } finally {
      setLoading(false);
    }
  }, [category, date, projectId]);

  useEffect(() => {
    void loadPhotos();
  }, [loadPhotos]);

  async function uploadPhoto(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId) return;
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest(`/api/projects/${projectId}/photos`, {
        method: "POST",
        body: form,
      });
      toast.success("Photo uploaded");
      setOpen(false);
      await loadPhotos();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to upload photo");
    } finally {
      setSubmitting(false);
    }
  }

  if (!projectId) return <ProjectEmpty projectsLoading={projectsLoading} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evidence"
        title="Photos"
        description="Filter and upload site progress images by category and date."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              <Upload className="size-4" /> Upload
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Upload site photo</DialogTitle>
                <DialogDescription>Add progress evidence for the selected project.</DialogDescription>
              </DialogHeader>
              <form className="space-y-4" onSubmit={uploadPhoto}>
                <div className="space-y-2"><Label>Photo</Label><Input name="file" type="file" accept="image/*" required /></div>
                <div className="space-y-2"><Label>Category</Label><select name="category" className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">{PHOTO_CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></div>
                <div className="space-y-2"><Label>Taken at</Label><Input name="takenAt" type="date" /></div>
                <div className="space-y-2"><Label>Caption</Label><Textarea name="caption" /></div>
                <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Uploading..." : "Upload photo"}</Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
          <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 rounded-lg border border-input bg-white px-3 text-sm">
            <option value="">All categories</option>
            {PHOTO_CATEGORIES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </select>
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="sm:max-w-52" />
          <Button variant="outline" onClick={() => { setCategory(""); setDate(""); }}>Clear filters</Button>
        </CardContent>
      </Card>

      {loading ? <LoadingState label="Loading photos..." /> : null}
      {error ? <ErrorState message={error} onRetry={() => void loadPhotos()} /> : null}
      {!loading && !error && photos.length === 0 ? <EmptyState title="No photos found" description="Upload site photos from mobile or desktop." /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {photos.map((photo) => (
          <Card key={photo.id} className="overflow-hidden">
            <div className="relative aspect-[4/3] bg-slate-100">
              <Image src={photo.fileUrl} alt={photo.caption || "Site photo"} fill unoptimized className="object-cover" />
            </div>
            <CardContent className="p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <StatusBadge value={photo.category} />
                <span className="text-xs text-slate-500">{formatDate(photo.takenAt)}</span>
              </div>
              <p className="text-sm font-medium text-slate-950">{photo.caption || "No caption"}</p>
              <p className="mt-1 text-xs text-slate-500">Uploaded by {photo.uploadedBy?.name ?? "Unknown"}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
