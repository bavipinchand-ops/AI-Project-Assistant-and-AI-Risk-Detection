import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";

export function ProjectLoading({ loading }: { loading: boolean }) {
  if (!loading) return null;
  return <LoadingState label="Loading project workspace..." />;
}

export function ProjectEmpty({ projectsLoading }: { projectsLoading: boolean }) {
  if (projectsLoading) return <LoadingState label="Loading projects..." />;
  return (
    <EmptyState
      title="Create a project to begin"
      description="Project-scoped modules unlock after your organization has at least one active project."
    />
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5" />
        <div className="flex-1">
          <p className="font-semibold">Unable to load this view</p>
          <p className="mt-1 text-sm">{message}</p>
          {onRetry ? (
            <Button variant="outline" className="mt-4 bg-white" onClick={onRetry}>
              Retry
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
