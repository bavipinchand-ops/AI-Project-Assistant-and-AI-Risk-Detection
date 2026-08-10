"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiRequest } from "@/lib/client-api";

export type ProjectSummary = {
  id: string;
  name: string;
  status: string;
  location: string;
  projectType: string;
  budget: number | string;
  organizationId: string;
  organization?: { id: string; name: string };
  startDate?: string;
  expectedCompletionDate?: string;
};

type ProjectsResponse = { projects: ProjectSummary[] };

type ProjectContextValue = {
  projectId: string | null;
  setProjectId: (projectId: string) => void;
  projects: ProjectSummary[];
  refresh: () => Promise<void>;
  loading: boolean;
  error: string | null;
};

const ProjectContext = createContext<ProjectContextValue | undefined>(undefined);
const STORAGE_KEY = "buildtrack:selectedProjectId";

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [projectId, setProjectIdState] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setProjectId = useCallback((nextProjectId: string) => {
    setProjectIdState(nextProjectId);
    window.localStorage.setItem(STORAGE_KEY, nextProjectId);
    document.cookie = `buildtrack_project_id=${nextProjectId}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<ProjectsResponse>("/api/projects");
      setProjects(data.projects);

      const stored =
        typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
      const selected =
        data.projects.find((project) => project.id === stored)?.id ?? data.projects[0]?.id ?? null;

      setProjectIdState(selected);
      if (selected) {
        window.localStorage.setItem(STORAGE_KEY, selected);
        document.cookie = `buildtrack_project_id=${selected}; path=/; max-age=31536000; samesite=lax`;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load projects");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ projectId, setProjectId, projects, refresh, loading, error }),
    [projectId, setProjectId, projects, refresh, loading, error]
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) throw new Error("useProject must be used within ProjectProvider");
  return context;
}
