"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { useProject } from "@/components/providers/project-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/project-states";
import { LoadingState } from "@/components/shared/loading-state";
import { Money } from "@/components/shared/money";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { apiRequest, formatDate } from "@/lib/client-api";
import type { Project } from "@/types/buildtrack";

type Organization = { id: string; name: string };

export default function ProjectsPage() {
  const { projects, loading, error, refresh, setProjectId } = useProject();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ organizations: Organization[] }>("/api/organizations")
      .then((data) => setOrganizations(data.organizations))
      .catch((err) => toast.error(err instanceof Error ? err.message : "Unable to load organizations"));
  }, []);

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const data = await apiRequest<{ project: Project }>("/api/projects", {
        method: "POST",
        body: JSON.stringify({
          organizationId: String(form.get("organizationId") || ""),
          name: String(form.get("name") || ""),
          projectType: String(form.get("projectType") || ""),
          location: String(form.get("location") || ""),
          description: String(form.get("description") || "") || null,
          startDate: String(form.get("startDate") || ""),
          expectedCompletionDate: String(form.get("expectedCompletionDate") || ""),
          budget: Number(form.get("budget") || 0),
          status: String(form.get("status") || "PLANNING"),
          role: "CONTRACTOR",
        }),
      });
      toast.success("Project created");
      setProjectId(data.project.id);
      await refresh();
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to create project");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portfolio"
        title="Projects"
        description="Create and manage your construction project portfolio."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              <Plus className="size-4" /> Create project
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create project</DialogTitle>
                <DialogDescription>
                  Add the basics. You can refine members and details later.
                </DialogDescription>
              </DialogHeader>
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={onCreate}>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="organizationId">Organization</Label>
                  <select
                    id="organizationId"
                    name="organizationId"
                    required
                    className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm"
                  >
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="name">Project name</Label>
                  <Input id="name" name="name" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="projectType">Project type</Label>
                  <Input id="projectType" name="projectType" placeholder="Residential villa" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input id="location" name="location" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="budget">Budget (INR)</Label>
                  <Input id="budget" name="budget" type="number" min="0" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start date</Label>
                  <Input id="startDate" name="startDate" type="date" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="expectedCompletionDate">Expected completion</Label>
                  <Input id="expectedCompletionDate" name="expectedCompletionDate" type="date" required />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="status">Status</Label>
                  <select id="status" name="status" className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">
                    <option value="PLANNING">Planning</option>
                    <option value="IN_PROGRESS">In progress</option>
                    <option value="ON_HOLD">On hold</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea id="description" name="description" rows={3} />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" className="w-full" disabled={submitting || organizations.length === 0}>
                    {submitting ? "Creating..." : "Create project"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {loading ? <LoadingState label="Loading projects..." /> : null}
      {error ? <ErrorState message={error} onRetry={() => void refresh()} /> : null}
      {!loading && !error && projects.length === 0 ? (
        <EmptyState title="No projects yet" description="Create your first BuildTrack project." />
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {projects.map((project) => (
          <Card key={project.id} className="transition hover:-translate-y-0.5 hover:shadow-lg">
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="font-heading text-2xl">{project.name}</CardTitle>
                  <p className="mt-1 text-sm text-slate-500">
                    {project.projectType} · {project.location}
                  </p>
                </div>
                <StatusBadge value={project.status} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-slate-500">Budget</p>
                  <p className="mt-1 font-semibold text-slate-950"><Money value={project.budget} /></p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-slate-500">Start</p>
                  <p className="mt-1 font-semibold text-slate-950">{formatDate(project.startDate)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-slate-500">Target</p>
                  <p className="mt-1 font-semibold text-slate-950">{formatDate(project.expectedCompletionDate)}</p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button onClick={() => setProjectId(project.id)}>
                  Select project
                </Button>
                <Button variant="outline" render={<Link href={`/projects/${project.id}`} />}>
                  View details
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
