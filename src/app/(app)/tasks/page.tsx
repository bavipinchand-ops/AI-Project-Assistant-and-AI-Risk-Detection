"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, Kanban, ListChecks, Plus } from "lucide-react";
import { useProject } from "@/components/providers/project-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState, ProjectEmpty } from "@/components/shared/project-states";
import { LoadingState } from "@/components/shared/loading-state";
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
import { apiRequest, formatDate, titleCase, toDateInputValue } from "@/lib/client-api";
import { useProjectResource } from "@/lib/use-project-resource";
import { TASK_PRIORITIES, TASK_STATUSES, type Task } from "@/types/buildtrack";

type TasksResponse = { tasks: Task[] };
type TaskFormMode = "create" | "edit";
const taskTabs = [
  { key: "list", label: "List", icon: ListChecks },
  { key: "kanban", label: "Kanban", icon: Kanban },
  { key: "calendar", label: "Calendar", icon: CalendarDays },
] as const;

function TaskForm({
  mode,
  task,
  onSubmit,
  submitting,
}: {
  mode: TaskFormMode;
  task?: Task;
  onSubmit: (payload: Record<string, string | number | null>) => Promise<void>;
  submitting: boolean;
}) {
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await onSubmit({
      name: String(form.get("name") || ""),
      description: String(form.get("description") || "") || null,
      startDate: String(form.get("startDate") || "") || null,
      dueDate: String(form.get("dueDate") || "") || null,
      priority: String(form.get("priority") || "MEDIUM"),
      status: String(form.get("status") || "NOT_STARTED"),
      completionPercent: Number(form.get("completionPercent") || 0),
    });
  }

  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor={`${mode}-name`}>Task name</Label>
        <Input id={`${mode}-name`} name="name" defaultValue={task?.name} required />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor={`${mode}-description`}>Description</Label>
        <Textarea id={`${mode}-description`} name="description" defaultValue={task?.description ?? ""} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${mode}-startDate`}>Start date</Label>
        <Input id={`${mode}-startDate`} name="startDate" type="date" defaultValue={toDateInputValue(task?.startDate)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${mode}-dueDate`}>Due date</Label>
        <Input id={`${mode}-dueDate`} name="dueDate" type="date" defaultValue={toDateInputValue(task?.dueDate)} />
      </div>
      <div className="space-y-2">
        <Label>Status</Label>
        <select name="status" defaultValue={task?.status ?? "NOT_STARTED"} className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">
          {TASK_STATUSES.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
        </select>
      </div>
      <div className="space-y-2">
        <Label>Priority</Label>
        <select name="priority" defaultValue={task?.priority ?? "MEDIUM"} className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">
          {TASK_PRIORITIES.map((priority) => <option key={priority} value={priority}>{titleCase(priority)}</option>)}
        </select>
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor={`${mode}-completionPercent`}>Completion %</Label>
        <Input
          id={`${mode}-completionPercent`}
          name="completionPercent"
          type="number"
          min="0"
          max="100"
          defaultValue={task?.completionPercent ?? 0}
        />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Saving..." : mode === "create" ? "Create task" : "Save task"}
        </Button>
      </div>
    </form>
  );
}

export default function TasksPage() {
  const { projectId, loading: projectsLoading } = useProject();
  const { data, loading, error, refresh } = useProjectResource<TasksResponse>(projectId, "/tasks");
  const [tab, setTab] = useState<"list" | "kanban" | "calendar">("list");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const tasks = useMemo(() => data?.tasks ?? [], [data?.tasks]);
  const groupedByMonth = useMemo(() => {
    return tasks.reduce<Record<string, Task[]>>((acc, task) => {
      const key = task.dueDate
        ? new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(task.dueDate))
        : "No due date";
      acc[key] = [...(acc[key] ?? []), task];
      return acc;
    }, {});
  }, [tasks]);

  async function createTask(payload: Record<string, string | number | null>) {
    if (!projectId) return;
    setSubmitting(true);
    try {
      await apiRequest(`/api/projects/${projectId}/tasks`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast.success("Task created");
      setCreateOpen(false);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to create task");
    } finally {
      setSubmitting(false);
    }
  }

  async function patchTask(taskId: string, payload: Record<string, string | number | null>) {
    if (!projectId) return;
    setSubmitting(true);
    try {
      await apiRequest(`/api/projects/${projectId}/tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      toast.success("Task updated");
      setEditingTask(null);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to update task");
    } finally {
      setSubmitting(false);
    }
  }

  if (!projectId) return <ProjectEmpty projectsLoading={projectsLoading} />;
  if (loading) return <LoadingState label="Loading tasks..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Execution"
        title="Tasks"
        description="Plan, update progress, and recover delayed work."
        actions={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger render={<Button />}>
              <Plus className="size-4" /> New task
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create task</DialogTitle>
                <DialogDescription>Add a site task for the selected project.</DialogDescription>
              </DialogHeader>
              <TaskForm mode="create" onSubmit={createTask} submitting={submitting} />
            </DialogContent>
          </Dialog>
        }
      />

      <div className="flex flex-wrap gap-2">
        {taskTabs.map(({ key, label, icon: Icon }) => (
          <Button
            key={key}
            variant={tab === key ? "default" : "outline"}
            onClick={() => setTab(key)}
          >
            <Icon className="size-4" /> {label}
          </Button>
        ))}
      </div>

      {tasks.length === 0 ? (
        <EmptyState title="No tasks yet" description="Create the first project task to begin tracking execution." />
      ) : null}

      {tab === "list" ? (
        <div className="space-y-3">
          {tasks.map((task) => (
            <Card key={task.id}>
              <CardContent className="p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-950">{task.name}</h3>
                      <StatusBadge value={task.status} />
                      <StatusBadge value={task.priority} />
                    </div>
                    <p className="mt-2 text-sm text-slate-500">{task.description || "No description"}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      Due {formatDate(task.dueDate)} · Assigned to {task.assignedTo?.name ?? "Unassigned"}
                    </p>
                  </div>
                  <div className="min-w-52">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Progress</span><span>{task.completionPercent}%</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-slate-100">
                      <div className="h-2 rounded-full bg-teal-600" style={{ width: `${task.completionPercent}%` }} />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => void patchTask(task.id, { completionPercent: Math.max(0, task.completionPercent - 10) })}>-10%</Button>
                      <Button size="sm" variant="outline" onClick={() => void patchTask(task.id, { completionPercent: Math.min(100, task.completionPercent + 10), status: task.completionPercent + 10 >= 100 ? "COMPLETED" : task.status })}>+10%</Button>
                      <Button size="sm" onClick={() => setEditingTask(task)}>Edit</Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "kanban" ? (
        <div className="grid gap-4 xl:grid-cols-4">
          {TASK_STATUSES.map((status) => (
            <Card key={status}>
              <CardHeader>
                <CardTitle className="text-base">{titleCase(status)}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {tasks.filter((task) => task.status === status).map((task) => (
                  <div key={task.id} className="rounded-2xl border border-slate-200 bg-white p-3">
                    <p className="font-medium text-slate-950">{task.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{task.completionPercent}% · Due {formatDate(task.dueDate)}</p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {TASK_STATUSES.filter((next) => next !== status).map((next) => (
                        <Button key={next} size="xs" variant="outline" onClick={() => void patchTask(task.id, { status: next })}>
                          {titleCase(next)}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "calendar" ? (
        <div className="space-y-4">
          {Object.entries(groupedByMonth).map(([month, monthTasks]) => (
            <Card key={month}>
              <CardHeader><CardTitle>{month}</CardTitle></CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                {monthTasks.map((task) => (
                  <div key={task.id} className="rounded-xl border border-slate-200 p-3">
                    <p className="font-medium text-slate-950">{task.name}</p>
                    <p className="mt-1 text-xs text-slate-500">Due {formatDate(task.dueDate)}</p>
                    <div className="mt-2 flex gap-2"><StatusBadge value={task.status} /><StatusBadge value={task.priority} /></div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      <Dialog open={Boolean(editingTask)} onOpenChange={(open) => !open && setEditingTask(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit task</DialogTitle>
            <DialogDescription>Update task scope, status, or progress.</DialogDescription>
          </DialogHeader>
          {editingTask ? (
            <TaskForm
              mode="edit"
              task={editingTask}
              submitting={submitting}
              onSubmit={(payload) => patchTask(editingTask.id, payload)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
