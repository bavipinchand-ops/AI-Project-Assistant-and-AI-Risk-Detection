"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useProject } from "@/components/providers/project-provider";
import { ErrorState } from "@/components/shared/project-states";
import { LoadingState } from "@/components/shared/loading-state";
import { Money } from "@/components/shared/money";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest, formatDate } from "@/lib/client-api";
import type { Project } from "@/types/buildtrack";

export default function ProjectDetailPage() {
  const params = useParams<{ projectId: string }>();
  const { setProjectId } = useProject();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setProjectId(params.projectId);
    setLoading(true);
    apiRequest<{ project: Project }>(`/api/projects/${params.projectId}`)
      .then((data) => setProject(data.project))
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load project"))
      .finally(() => setLoading(false));
  }, [params.projectId, setProjectId]);

  if (loading) return <LoadingState label="Loading project..." />;
  if (error) return <ErrorState message={error} />;
  if (!project) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Project overview"
        title={project.name}
        description={project.description || `${project.projectType} in ${project.location}`}
        actions={<StatusBadge value={project.status} />}
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader><CardTitle className="text-sm text-slate-500">Budget</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold"><Money value={project.budget} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm text-slate-500">Start date</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatDate(project.startDate)}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm text-slate-500">Target completion</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatDate(project.expectedCompletionDate)}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm text-slate-500">Organization</CardTitle></CardHeader>
          <CardContent className="text-lg font-semibold">{project.organization?.name ?? "Not assigned"}</CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Delivery team</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          {[
            ["Homeowner", project.owner?.name, project.owner?.email],
            ["Contractor", project.contractor?.name, project.contractor?.email],
            ["Project manager", project.projectManager?.name, project.projectManager?.email],
          ].map(([role, name, email]) => (
            <div key={role} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-500">{role}</p>
              <p className="mt-1 font-semibold text-slate-950">{name || "Not assigned"}</p>
              {email ? <p className="mt-1 text-xs text-slate-500">{email}</p> : null}
            </div>
          ))}
        </CardContent>
      </Card>
      <div className="flex flex-wrap gap-2">
        <Button render={<Link href="/dashboard" />}>Open dashboard</Button>
        <Button variant="outline" render={<Link href="/tasks" />}>View tasks</Button>
        <Button variant="outline" render={<Link href="/boq" />}>Review BOQ</Button>
      </div>
    </div>
  );
}
