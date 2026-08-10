"use client";

import { useEffect, useMemo, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { Bell, ChevronDown, LogOut, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MobileNav } from "@/components/layout/mobile-nav";
import { useProject } from "@/components/providers/project-provider";
import { apiRequest, formatDate } from "@/lib/client-api";

type Notification = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

type NotificationsResponse = {
  notifications: Notification[];
  unread: number;
};

export function Topbar() {
  const { data: session } = useSession();
  const { projectId, setProjectId, projects, refresh, loading } = useProject();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === projectId),
    [projectId, projects]
  );

  async function loadNotifications() {
    try {
      setNotificationsError(null);
      const data = await apiRequest<NotificationsResponse>("/api/notifications?pageSize=8");
      setNotifications(data.notifications);
      setUnread(data.unread);
    } catch (err) {
      setNotificationsError(
        err instanceof Error ? err.message : "Unable to load notifications"
      );
    }
  }

  async function markAllRead() {
    await apiRequest<{ updated: number }>("/api/notifications", {
      method: "PATCH",
      body: JSON.stringify({ all: true }),
    });
    await loadNotifications();
  }

  useEffect(() => {
    void loadNotifications();
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur">
      <div className="flex min-h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <MobileNav />
        <div className="min-w-0 flex-1">
          <p className="hidden text-xs font-semibold uppercase tracking-[0.18em] text-teal-700 sm:block">
            Current project
          </p>
          <div className="flex items-center gap-2">
            <select
              value={projectId ?? ""}
              onChange={(event) => setProjectId(event.target.value)}
              disabled={loading || projects.length === 0}
              className="w-full max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
            >
              {projects.length === 0 ? (
                <option value="">No projects yet</option>
              ) : (
                projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))
              )}
            </select>
            <Button
              variant="ghost"
              size="icon"
              title="Refresh projects"
              onClick={() => void refresh()}
            >
              <RefreshCw className="size-4" />
            </Button>
          </div>
          {selectedProject ? (
            <p className="mt-1 hidden truncate text-xs text-slate-500 sm:block">
              {selectedProject.location} · {selectedProject.projectType}
            </p>
          ) : null}
        </div>

        <details className="group relative">
          <summary className="list-none">
            <Button variant="outline" size="icon" className="relative">
              <Bell className="size-4" />
              {unread > 0 ? (
                <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-teal-700 text-[10px] font-semibold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
              <span className="sr-only">Notifications</span>
            </Button>
          </summary>
          <div className="absolute right-0 mt-3 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
              <p className="font-semibold text-slate-950">Notifications</p>
              <Button variant="ghost" size="sm" onClick={() => void markAllRead()}>
                Mark read
              </Button>
            </div>
            {notificationsError ? (
              <p className="py-4 text-sm text-red-600">{notificationsError}</p>
            ) : notifications.length === 0 ? (
              <p className="py-4 text-sm text-slate-500">No notifications yet.</p>
            ) : (
              <div className="max-h-96 overflow-y-auto py-2">
                {notifications.map((notification) => (
                  <a
                    key={notification.id}
                    href={notification.link ?? "#"}
                    className="block rounded-xl px-3 py-2 hover:bg-slate-50"
                  >
                    <div className="flex items-start gap-2">
                      <span className="mt-1 size-2 rounded-full bg-teal-600 opacity-100 data-[read=true]:opacity-20" data-read={Boolean(notification.readAt)} />
                      <span>
                        <span className="block text-sm font-medium text-slate-950">
                          {notification.title}
                        </span>
                        {notification.body ? (
                          <span className="mt-0.5 block text-xs leading-5 text-slate-500">
                            {notification.body}
                          </span>
                        ) : null}
                        <span className="mt-1 block text-[11px] text-slate-400">
                          {formatDate(notification.createdAt)}
                        </span>
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        </details>

        <details className="group relative">
          <summary className="list-none">
            <Button variant="outline" className="h-10 gap-2 rounded-full px-2 pr-3">
              <span className="grid size-7 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                {session?.user?.name?.charAt(0) ?? "U"}
              </span>
              <span className="hidden max-w-28 truncate text-sm sm:block">
                {session?.user?.name ?? "User"}
              </span>
              <ChevronDown className="size-3" />
            </Button>
          </summary>
          <div className="absolute right-0 mt-3 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
            <div className="px-3 py-2">
              <p className="text-sm font-semibold text-slate-950">{session?.user?.name}</p>
              <p className="truncate text-xs text-slate-500">{session?.user?.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void signOut({ callbackUrl: "/login" })}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
            >
              <LogOut className="size-4" />
              Logout
            </button>
          </div>
        </details>
      </div>
    </header>
  );
}
