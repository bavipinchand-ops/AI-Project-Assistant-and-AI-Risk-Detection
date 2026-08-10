import type { ProjectRole } from "@/generated/prisma/client";

export type Permission =
  | "project:view"
  | "project:create"
  | "project:manage"
  | "boq:view"
  | "boq:manage"
  | "task:view"
  | "task:manage"
  | "task:update"
  | "procurement:view"
  | "procurement:manage"
  | "report:view"
  | "report:create"
  | "photo:view"
  | "photo:upload"
  | "issue:view"
  | "issue:create"
  | "issue:manage"
  | "approval:view"
  | "approval:request"
  | "approval:decide"
  | "expense:view"
  | "expense:submit"
  | "expense:manage"
  | "document:view"
  | "document:manage"
  | "dashboard:view"
  | "members:manage";

const ROLE_PERMISSIONS: Record<ProjectRole, Permission[]> = {
  HOMEOWNER: [
    "project:view",
    "dashboard:view",
    "boq:view",
    "task:view",
    "procurement:view",
    "photo:view",
    "issue:view",
    "approval:view",
    "approval:decide",
    "expense:view",
    "document:view",
    "report:view",
  ],
  CONTRACTOR: [
    "project:view",
    "project:create",
    "project:manage",
    "dashboard:view",
    "boq:view",
    "boq:manage",
    "task:view",
    "task:manage",
    "task:update",
    "procurement:view",
    "procurement:manage",
    "report:view",
    "report:create",
    "photo:view",
    "photo:upload",
    "issue:view",
    "issue:create",
    "issue:manage",
    "approval:view",
    "approval:request",
    "expense:view",
    "expense:submit",
    "document:view",
    "document:manage",
    "members:manage",
  ],
  PROJECT_MANAGER: [
    "project:view",
    "project:manage",
    "dashboard:view",
    "boq:view",
    "boq:manage",
    "task:view",
    "task:manage",
    "task:update",
    "procurement:view",
    "procurement:manage",
    "report:view",
    "photo:view",
    "photo:upload",
    "issue:view",
    "issue:create",
    "issue:manage",
    "approval:view",
    "approval:request",
    "approval:decide",
    "expense:view",
    "expense:manage",
    "document:view",
    "document:manage",
    "members:manage",
  ],
  SITE_ENGINEER: [
    "project:view",
    "dashboard:view",
    "boq:view",
    "task:view",
    "task:update",
    "procurement:view",
    "report:view",
    "report:create",
    "photo:view",
    "photo:upload",
    "issue:view",
    "issue:create",
    "approval:view",
    "expense:view",
    "document:view",
  ],
};

export function can(role: ProjectRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function permissionsFor(role: ProjectRole): Permission[] {
  return [...ROLE_PERMISSIONS[role]];
}

export function canApprove(role: ProjectRole | null | undefined): boolean {
  return can(role, "approval:decide");
}
