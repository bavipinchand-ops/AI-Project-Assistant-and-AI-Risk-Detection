import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can, type Permission } from "@/lib/rbac";
import type { ProjectRole } from "@/generated/prisma/client";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function jsonError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new ApiError(401, "Unauthorized");
  }
  return session.user as { id: string; email: string; name: string };
}

export async function getUserOrgMembership(userId: string, organizationId?: string) {
  const where = organizationId
    ? { userId, organizationId }
    : { userId };
  return prisma.organizationMember.findFirst({
    where,
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function requireOrgAccess(userId: string, organizationId: string) {
  const membership = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: { organizationId, userId },
    },
    include: { organization: true },
  });
  if (!membership || membership.organization.deletedAt) {
    throw new ApiError(403, "No access to this organization");
  }
  return membership;
}

export async function getProjectAccess(userId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, deletedAt: null },
    include: {
      members: { where: { userId } },
      organization: { include: { members: { where: { userId } } } },
    },
  });
  if (!project) throw new ApiError(404, "Project not found");

  const member = project.members[0];
  const orgMember = project.organization.members[0];
  if (!member && !orgMember) {
    throw new ApiError(403, "No access to this project");
  }

  const role: ProjectRole | null = member?.role ?? null;
  return { project, role, orgMember, member };
}

export async function requireProjectPermission(
  userId: string,
  projectId: string,
  permission: Permission
) {
  const access = await getProjectAccess(userId, projectId);
  // Org owners/admins can manage within tenant if no project role
  if (!access.role && access.orgMember && ["ORG_OWNER", "ORG_ADMIN"].includes(access.orgMember.role)) {
    return { ...access, role: "PROJECT_MANAGER" as ProjectRole };
  }
  if (!can(access.role, permission)) {
    throw new ApiError(403, "Insufficient permissions");
  }
  return access;
}

export function parsePagination(url: URL) {
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") || 20)));
  const skip = (page - 1) * pageSize;
  return { page, pageSize, skip, take: pageSize };
}

const rateMap = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit = 20, windowMs = 60_000) {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || entry.resetAt < now) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count > limit) {
    throw new ApiError(429, "Too many requests. Please try again later.");
  }
}
