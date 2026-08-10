import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import {
  ApprovalStatus,
  ApprovalType,
  BoqCategory,
  DocumentCategory,
  ExpenseCategory,
  ExpenseStatus,
  IssueSeverity,
  IssueStatus,
  MaterialRequestStatus,
  MilestoneStatus,
  PhotoCategory,
  Prisma,
  Priority,
  ProjectRole,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import {
  ApiError,
  jsonError,
  jsonOk,
  parsePagination,
  requireOrgAccess,
  requireProjectPermission,
  requireUser,
} from "@/lib/api";
import { logActivity, notifyProjectMembers, notifyUser } from "@/lib/activity";
import { can, type Permission } from "@/lib/rbac";
import { calcBoqEstimatedAmount, calcBoqVariance, toNumber } from "@/lib/calculations";
import {
  ALLOWED_DOCUMENT_TYPES,
  ALLOWED_IMAGE_TYPES,
  MAX_UPLOAD_BYTES,
  getStorage,
} from "@/lib/storage";
import { getDashboardData } from "@/services/dashboard";

type RouteContext<T extends Record<string, string | string[]>> = { params: Promise<T> };

const idSchema = z.string().uuid();
const moneySchema = z.coerce.number().finite().nonnegative();
const positiveMoneySchema = z.coerce.number().finite().positive();
const dateSchema = z.coerce.date();
const nullableString = z.string().trim().min(1).nullable().optional();

function enumValues<T extends Record<string, string>>(values: T) {
  return Object.values(values) as [T[keyof T], ...T[keyof T][]];
}

function enumSchema<T extends Record<string, string>>(values: T) {
  return z.enum(enumValues(values));
}

function handleRouteError(error: unknown) {
  if (error instanceof z.ZodError) {
    return jsonError(new ApiError(422, error.issues[0]?.message || "Validation error"));
  }
  if (error instanceof SyntaxError) {
    return jsonError(new ApiError(400, "Invalid JSON body"));
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return jsonError(new ApiError(409, "Record already exists"));
    if (error.code === "P2025") return jsonError(new ApiError(404, "Record not found"));
  }
  return jsonError(error);
}

async function parseJson<T extends z.ZodType>(req: NextRequest, schema: T): Promise<z.infer<T>> {
  return schema.parse(await req.json());
}

async function requireAnyProjectPermission(
  userId: string,
  projectId: string,
  permissions: Permission[]
) {
  let forbidden: ApiError | null = null;
  for (const permission of permissions) {
    try {
      return await requireProjectPermission(userId, projectId, permission);
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        forbidden = error;
        continue;
      }
      throw error;
    }
  }
  throw forbidden || new ApiError(403, "Insufficient permissions");
}

function slugify(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);
  return `${base || "org"}-${randomBytes(3).toString("hex")}`;
}

function csvEscape(value: unknown) {
  const raw = value == null ? "" : String(value);
  return /[",\n\r]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
}

function getString(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function getFile(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new ApiError(422, "File is required");
  }
  return file;
}

function validateUploadFile(file: File, allowedTypes: readonly string[]) {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(413, `File exceeds ${MAX_UPLOAD_BYTES} bytes`);
  }
  if (!allowedTypes.includes(file.type)) {
    throw new ApiError(415, "Unsupported file type");
  }
}

async function uploadFile(file: File, folder: string) {
  return getStorage().upload({
    buffer: Buffer.from(await file.arrayBuffer()),
    filename: file.name || "upload",
    contentType: file.type || "application/octet-stream",
    folder,
  });
}

function mimeFromKey(key: string) {
  const extension = key.split(".").pop()?.toLowerCase();
  const byExtension: Record<string, string> = {
    csv: "text/csv",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    gif: "image/gif",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    pdf: "application/pdf",
    png: "image/png",
    txt: "text/plain",
    webp: "image/webp",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
  return extension ? byExtension[extension] || "application/octet-stream" : "application/octet-stream";
}

async function assertProjectResource(
  model: "boqItem" | "task" | "milestone" | "materialRequest" | "expense" | "issue" | "approval" | "document",
  id: string,
  projectId: string
) {
  const record =
    model === "boqItem"
      ? await prisma.boqItem.findFirst({ where: { id, projectId, deletedAt: null } })
      : model === "task"
        ? await prisma.task.findFirst({ where: { id, projectId, deletedAt: null } })
        : model === "milestone"
          ? await prisma.milestone.findFirst({ where: { id, projectId, deletedAt: null } })
          : model === "materialRequest"
            ? await prisma.materialRequest.findFirst({ where: { id, projectId, deletedAt: null } })
            : model === "expense"
              ? await prisma.expense.findFirst({ where: { id, projectId, deletedAt: null } })
              : model === "issue"
                ? await prisma.issue.findFirst({ where: { id, projectId, deletedAt: null } })
                : model === "approval"
                  ? await prisma.approval.findFirst({ where: { id, projectId } })
                  : await prisma.document.findFirst({ where: { id, projectId, deletedAt: null } });
  if (!record) throw new ApiError(404, "Record not found");
  return record;
}

function memberIncludes() {
  return {
    user: { select: { id: true, name: true, email: true, phone: true, avatarUrl: true } },
  };
}

const profilePatchSchema = z.object({
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().min(5).nullable().optional(),
});

export async function profileGet() {
  try {
    const user = await requireUser();
    const profile = await prisma.user.findFirst({
      where: { id: user.id, deletedAt: null },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        avatarUrl: true,
        createdAt: true,
        organizationMembers: {
          include: { organization: true },
          orderBy: { createdAt: "asc" },
        },
        projectMembers: {
          include: {
            project: {
              select: {
                id: true,
                name: true,
                organizationId: true,
                status: true,
                deletedAt: true,
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!profile) throw new ApiError(404, "User not found");

    return jsonOk({
      user: {
        id: profile.id,
        email: profile.email,
        name: profile.name,
        phone: profile.phone,
        avatarUrl: profile.avatarUrl,
        createdAt: profile.createdAt,
      },
      organizations: profile.organizationMembers
        .filter((membership) => !membership.organization.deletedAt)
        .map((membership) => membership.organization),
      organizationMemberships: profile.organizationMembers.filter(
        (membership) => !membership.organization.deletedAt
      ),
      projectMemberships: profile.projectMembers.filter(
        (membership) => !membership.project.deletedAt
      ),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function profilePatch(req: NextRequest) {
  try {
    const user = await requireUser();
    const data = await parseJson(req, profilePatchSchema);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
      select: { id: true, email: true, name: true, phone: true, avatarUrl: true },
    });
    return jsonOk({ user: updated });
  } catch (error) {
    return handleRouteError(error);
  }
}

const organizationCreateSchema = z.object({
  name: z.string().trim().min(2),
});

export async function organizationsGet() {
  try {
    const user = await requireUser();
    const organizations = await prisma.organization.findMany({
      where: { deletedAt: null, members: { some: { userId: user.id } } },
      include: {
        members: {
          include: memberIncludes(),
          orderBy: { createdAt: "asc" },
        },
        _count: { select: { projects: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    return jsonOk({ organizations });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function organizationsPost(req: NextRequest) {
  try {
    const user = await requireUser();
    const data = await parseJson(req, organizationCreateSchema);
    const organization = await prisma.organization.create({
      data: {
        name: data.name,
        slug: slugify(data.name),
        members: {
          create: {
            userId: user.id,
            role: "ORG_OWNER",
          },
        },
      },
      include: { members: { include: memberIncludes() } },
    });
    return jsonOk({ organization }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

const projectCreateSchema = z.object({
  organizationId: idSchema,
  name: z.string().trim().min(2),
  projectType: z.string().trim().min(1),
  location: z.string().trim().min(1),
  description: nullableString,
  startDate: dateSchema,
  expectedCompletionDate: dateSchema,
  budget: moneySchema,
  ownerUserId: idSchema.nullable().optional(),
  contractorUserId: idSchema.nullable().optional(),
  projectManagerUserId: idSchema.nullable().optional(),
  status: enumSchema(ProjectStatus).optional(),
  role: z.enum([ProjectRole.CONTRACTOR, ProjectRole.PROJECT_MANAGER]).default(ProjectRole.CONTRACTOR),
});

const projectPatchSchema = projectCreateSchema
  .omit({ organizationId: true, role: true })
  .partial();

export async function projectsGet() {
  try {
    const user = await requireUser();
    const projects = await prisma.project.findMany({
      where: {
        deletedAt: null,
        organization: { deletedAt: null, members: { some: { userId: user.id } } },
      },
      include: {
        organization: true,
        owner: { select: { id: true, name: true, email: true } },
        contractor: { select: { id: true, name: true, email: true } },
        projectManager: { select: { id: true, name: true, email: true } },
        members: { where: { userId: user.id } },
      },
      orderBy: { createdAt: "desc" },
    });
    return jsonOk({ projects });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function projectsPost(req: NextRequest) {
  try {
    const user = await requireUser();
    const data = await parseJson(req, projectCreateSchema);
    await requireOrgAccess(user.id, data.organizationId);

    const project = await prisma.$transaction(async (tx) => {
      const userIds = [
        data.ownerUserId,
        data.contractorUserId,
        data.projectManagerUserId,
      ].filter(Boolean) as string[];
      if (userIds.length > 0) {
        const existingUsers = await tx.user.count({
          where: { id: { in: [...new Set(userIds)] }, deletedAt: null },
        });
        if (existingUsers !== new Set(userIds).size) {
          throw new ApiError(422, "One or more project users do not exist");
        }
      }

      const memberRoles = new Map<string, ProjectRole>();
      memberRoles.set(user.id, data.role);
      if (data.ownerUserId && !memberRoles.has(data.ownerUserId)) {
        memberRoles.set(data.ownerUserId, ProjectRole.HOMEOWNER);
      }
      if (data.contractorUserId && !memberRoles.has(data.contractorUserId)) {
        memberRoles.set(data.contractorUserId, ProjectRole.CONTRACTOR);
      }
      if (data.projectManagerUserId && !memberRoles.has(data.projectManagerUserId)) {
        memberRoles.set(data.projectManagerUserId, ProjectRole.PROJECT_MANAGER);
      }

      return tx.project.create({
        data: {
          organizationId: data.organizationId,
          name: data.name,
          projectType: data.projectType,
          location: data.location,
          description: data.description ?? null,
          startDate: data.startDate,
          expectedCompletionDate: data.expectedCompletionDate,
          budget: data.budget,
          status: data.status ?? ProjectStatus.PLANNING,
          ownerUserId: data.ownerUserId ?? null,
          contractorUserId: data.contractorUserId ?? null,
          projectManagerUserId: data.projectManagerUserId ?? null,
          createdById: user.id,
          members: {
            create: Array.from(memberRoles.entries()).map(([userId, role]) => ({ userId, role })),
          },
        },
        include: {
          organization: true,
          owner: { select: { id: true, name: true, email: true } },
          contractor: { select: { id: true, name: true, email: true } },
          projectManager: { select: { id: true, name: true, email: true } },
          members: { include: memberIncludes() },
        },
      });
    });

    await logActivity({
      projectId: project.id,
      actorId: user.id,
      type: "project.created",
      message: `Created project ${project.name}`,
    });

    return jsonOk({ project }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function projectGet(_req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "project:view");
    const project = await prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
      include: {
        organization: true,
        owner: { select: { id: true, name: true, email: true } },
        contractor: { select: { id: true, name: true, email: true } },
        projectManager: { select: { id: true, name: true, email: true } },
        members: { include: memberIncludes(), orderBy: { createdAt: "asc" } },
      },
    });
    if (!project) throw new ApiError(404, "Project not found");
    return jsonOk({ project });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function projectPatch(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "project:manage");
    const data = await parseJson(req, projectPatchSchema);
    const project = await prisma.project.update({
      where: { id: projectId },
      data,
      include: {
        organization: true,
        owner: { select: { id: true, name: true, email: true } },
        contractor: { select: { id: true, name: true, email: true } },
        projectManager: { select: { id: true, name: true, email: true } },
      },
    });
    await logActivity({
      projectId,
      actorId: user.id,
      type: "project.updated",
      message: `Updated project ${project.name}`,
      meta: data,
    });
    return jsonOk({ project });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function projectDelete(_req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "project:manage");
    const project = await prisma.project.update({
      where: { id: projectId },
      data: { deletedAt: new Date() },
    });
    await logActivity({
      projectId,
      actorId: user.id,
      type: "project.deleted",
      message: `Archived project ${project.name}`,
    });
    return jsonOk({ project });
  } catch (error) {
    return handleRouteError(error);
  }
}

const memberCreateSchema = z
  .object({
    userId: idSchema.optional(),
    email: z.string().email().optional(),
    role: enumSchema(ProjectRole),
  })
  .refine((data) => data.userId || data.email, "userId or email is required");

export async function projectMembersGet(
  _req: NextRequest,
  context: RouteContext<{ projectId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "project:view");
    const members = await prisma.projectMember.findMany({
      where: { projectId },
      include: memberIncludes(),
      orderBy: { createdAt: "asc" },
    });
    return jsonOk({ members });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function projectMembersPost(
  req: NextRequest,
  context: RouteContext<{ projectId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "members:manage");
    const data = await parseJson(req, memberCreateSchema);
    const targetUser = await prisma.user.findFirst({
      where: data.userId
        ? { id: data.userId, deletedAt: null }
        : { email: data.email?.toLowerCase(), deletedAt: null },
      select: { id: true, name: true, email: true },
    });
    if (!targetUser) throw new ApiError(404, "User not found");
    const member = await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId, userId: targetUser.id } },
      update: { role: data.role },
      create: { projectId, userId: targetUser.id, role: data.role },
      include: memberIncludes(),
    });
    await logActivity({
      projectId,
      actorId: user.id,
      type: "member.upserted",
      message: `Added ${targetUser.name} as ${data.role}`,
      meta: { userId: targetUser.id, role: data.role },
    });
    await notifyUser({
      userId: targetUser.id,
      projectId,
      type: "project.member_added",
      title: "Added to project",
      body: "You were added to a BuildTrack project.",
      link: `/projects/${projectId}`,
    });
    return jsonOk({ member }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function projectDashboardGet(
  _req: NextRequest,
  context: RouteContext<{ projectId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "dashboard:view");
    const dashboard = await getDashboardData(projectId);
    if (!dashboard) throw new ApiError(404, "Project not found");
    return jsonOk({ dashboard });
  } catch (error) {
    return handleRouteError(error);
  }
}

const boqCreateSchema = z.object({
  item: z.string().trim().min(1),
  category: enumSchema(BoqCategory),
  unit: z.string().trim().min(1),
  quantity: positiveMoneySchema,
  estimatedRate: moneySchema,
  actualAmount: moneySchema.default(0),
});

const boqPatchSchema = boqCreateSchema.partial();

export async function boqGet(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "boq:view");
    const { searchParams } = req.nextUrl;
    const category = searchParams.get("category");
    const search = searchParams.get("search");
    const items = await prisma.boqItem.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(category ? { category: category as BoqCategory } : {}),
        ...(search ? { item: { contains: search, mode: "insensitive" } } : {}),
      },
      orderBy: [{ category: "asc" }, { item: "asc" }],
    });
    return jsonOk({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function boqPost(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "boq:manage");
    const data = await parseJson(req, boqCreateSchema);
    const estimatedAmount = calcBoqEstimatedAmount(data.quantity, data.estimatedRate);
    const variance = calcBoqVariance(data.actualAmount, estimatedAmount);
    const item = await prisma.boqItem.create({
      data: {
        projectId,
        ...data,
        estimatedAmount,
        variance,
      },
    });
    await logActivity({
      projectId,
      actorId: user.id,
      type: "boq.created",
      message: `Added BOQ item ${item.item}`,
      meta: { itemId: item.id },
    });
    return jsonOk({ item }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function boqItemPatch(
  req: NextRequest,
  context: RouteContext<{ projectId: string; itemId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, itemId } = await context.params;
    await requireProjectPermission(user.id, projectId, "boq:manage");
    const existing = await prisma.boqItem.findFirst({
      where: { id: itemId, projectId, deletedAt: null },
    });
    if (!existing) throw new ApiError(404, "Record not found");
    const data = await parseJson(req, boqPatchSchema);
    const quantity = data.quantity ?? toNumber(existing.quantity);
    const estimatedRate = data.estimatedRate ?? toNumber(existing.estimatedRate);
    const actualAmount = data.actualAmount ?? toNumber(existing.actualAmount);
    const estimatedAmount = calcBoqEstimatedAmount(quantity, estimatedRate);
    const variance = calcBoqVariance(actualAmount, estimatedAmount);
    const item = await prisma.boqItem.update({
      where: { id: itemId },
      data: { ...data, estimatedAmount, variance },
    });
    await logActivity({
      projectId,
      actorId: user.id,
      type: "boq.updated",
      message: `Updated BOQ item ${item.item}`,
      meta: { itemId },
    });
    return jsonOk({ item });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function boqItemDelete(
  _req: NextRequest,
  context: RouteContext<{ projectId: string; itemId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, itemId } = await context.params;
    await requireProjectPermission(user.id, projectId, "boq:manage");
    await assertProjectResource("boqItem", itemId, projectId);
    const item = await prisma.boqItem.update({
      where: { id: itemId },
      data: { deletedAt: new Date() },
    });
    return jsonOk({ item });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function boqExportGet(
  _req: NextRequest,
  context: RouteContext<{ projectId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "boq:view");
    const items = await prisma.boqItem.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ category: "asc" }, { item: "asc" }],
    });
    const rows = [
      ["Item", "Category", "Unit", "Quantity", "Estimated Rate", "Estimated Amount", "Actual Amount", "Variance"],
      ...items.map((item) => [
        item.item,
        item.category,
        item.unit,
        toNumber(item.quantity),
        toNumber(item.estimatedRate),
        toNumber(item.estimatedAmount),
        toNumber(item.actualAmount),
        toNumber(item.variance),
      ]),
    ];
    const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\n");
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="boq-${projectId}.csv"`,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

const taskCreateSchema = z.object({
  phaseId: idSchema.nullable().optional(),
  name: z.string().trim().min(1),
  description: nullableString,
  assignedToId: idSchema.nullable().optional(),
  startDate: dateSchema.nullable().optional(),
  dueDate: dateSchema.nullable().optional(),
  priority: enumSchema(TaskPriority).default(TaskPriority.MEDIUM),
  status: enumSchema(TaskStatus).default(TaskStatus.NOT_STARTED),
  completionPercent: z.coerce.number().int().min(0).max(100).default(0),
});

const taskPatchSchema = taskCreateSchema.partial();

async function assertPhase(projectId: string, phaseId?: string | null) {
  if (!phaseId) return;
  const phase = await prisma.projectPhase.findFirst({ where: { id: phaseId, projectId } });
  if (!phase) throw new ApiError(422, "Phase does not belong to this project");
}

export async function tasksGet(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "task:view");
    const status = req.nextUrl.searchParams.get("status");
    const search = req.nextUrl.searchParams.get("search");
    const tasks = await prisma.task.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(status ? { status: status as TaskStatus } : {}),
        ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
      },
      include: {
        phase: true,
        assignedTo: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });
    return jsonOk({ tasks });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function tasksPost(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "task:manage");
    const data = await parseJson(req, taskCreateSchema);
    await assertPhase(projectId, data.phaseId);
    const task = await prisma.task.create({
      data: { projectId, createdById: user.id, ...data },
    });
    if (task.assignedToId) {
      await notifyUser({
        userId: task.assignedToId,
        projectId,
        type: "task.assigned",
        title: "Task assigned",
        body: `You were assigned task: ${task.name}`,
        link: `/projects/${projectId}/tasks/${task.id}`,
      });
    }
    return jsonOk({ task }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function taskPatch(
  req: NextRequest,
  context: RouteContext<{ projectId: string; taskId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, taskId } = await context.params;
    const access = await requireProjectPermission(user.id, projectId, "task:update");
    const existing = await prisma.task.findFirst({
      where: { id: taskId, projectId, deletedAt: null },
    });
    if (!existing) throw new ApiError(404, "Record not found");
    if (access.role && !can(access.role, "task:manage") && existing.assignedToId !== user.id) {
      throw new ApiError(403, "Only assignees can update this task");
    }
    const data = await parseJson(req, taskPatchSchema);
    await assertPhase(projectId, data.phaseId);
    const task = await prisma.task.update({
      where: { id: taskId },
      data,
    });
    if (data.assignedToId && data.assignedToId !== existing.assignedToId) {
      await notifyUser({
        userId: data.assignedToId,
        projectId,
        type: "task.assigned",
        title: "Task assigned",
        body: `You were assigned task: ${task.name}`,
        link: `/projects/${projectId}/tasks/${task.id}`,
      });
    }
    await logActivity({
      projectId,
      actorId: user.id,
      type: "task.updated",
      message: `Updated task ${task.name}`,
      meta: { taskId, changes: data },
    });
    return jsonOk({ task });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function taskDelete(
  _req: NextRequest,
  context: RouteContext<{ projectId: string; taskId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, taskId } = await context.params;
    await requireProjectPermission(user.id, projectId, "task:manage");
    await assertProjectResource("task", taskId, projectId);
    const task = await prisma.task.update({
      where: { id: taskId },
      data: { deletedAt: new Date() },
    });
    return jsonOk({ task });
  } catch (error) {
    return handleRouteError(error);
  }
}

const milestoneCreateSchema = z.object({
  name: z.string().trim().min(1),
  description: nullableString,
  targetDate: dateSchema,
  actualDate: dateSchema.nullable().optional(),
  status: enumSchema(MilestoneStatus).default(MilestoneStatus.NOT_STARTED),
  completionPercent: z.coerce.number().int().min(0).max(100).default(0),
});

const milestonePatchSchema = milestoneCreateSchema.partial();

export async function milestonesGet(
  _req: NextRequest,
  context: RouteContext<{ projectId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "project:view");
    const milestones = await prisma.milestone.findMany({
      where: { projectId, deletedAt: null },
      orderBy: { targetDate: "asc" },
    });
    return jsonOk({ milestones });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function milestonesPost(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "project:manage");
    const data = await parseJson(req, milestoneCreateSchema);
    const milestone = await prisma.milestone.create({ data: { projectId, ...data } });
    return jsonOk({ milestone }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function milestonePatch(
  req: NextRequest,
  context: RouteContext<{ projectId: string; milestoneId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, milestoneId } = await context.params;
    await requireProjectPermission(user.id, projectId, "project:manage");
    await assertProjectResource("milestone", milestoneId, projectId);
    const data = await parseJson(req, milestonePatchSchema);
    const milestone = await prisma.milestone.update({ where: { id: milestoneId }, data });
    return jsonOk({ milestone });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function milestoneDelete(
  _req: NextRequest,
  context: RouteContext<{ projectId: string; milestoneId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, milestoneId } = await context.params;
    await requireProjectPermission(user.id, projectId, "project:manage");
    await assertProjectResource("milestone", milestoneId, projectId);
    const milestone = await prisma.milestone.update({
      where: { id: milestoneId },
      data: { deletedAt: new Date() },
    });
    return jsonOk({ milestone });
  } catch (error) {
    return handleRouteError(error);
  }
}

const materialCreateSchema = z.object({
  materialId: idSchema.nullable().optional(),
  materialName: z.string().trim().min(1),
  quantity: positiveMoneySchema,
  unit: z.string().trim().min(1).nullable().optional(),
  requiredDate: dateSchema,
  priority: enumSchema(Priority).default(Priority.MEDIUM),
  status: enumSchema(MaterialRequestStatus).default(MaterialRequestStatus.REQUESTED),
  estimatedCost: moneySchema.nullable().optional(),
  notes: nullableString,
});

const materialStatusSchema = z.object({
  status: enumSchema(MaterialRequestStatus),
});

export async function materialsGet(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "procurement:view");
    const status = req.nextUrl.searchParams.get("status");
    const requests = await prisma.materialRequest.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(status ? { status: status as MaterialRequestStatus } : {}),
      },
      include: {
        material: true,
        requestedBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { requiredDate: "asc" },
    });
    return jsonOk({ requests });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function materialsPost(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "procurement:manage");
    const data = await parseJson(req, materialCreateSchema);
    const result = await prisma.$transaction(async (tx) => {
      const materialRequest = await tx.materialRequest.create({
        data: { projectId, requestedById: user.id, ...data },
      });
      const approval =
        materialRequest.status === MaterialRequestStatus.REQUESTED
          ? await tx.approval.create({
              data: {
                projectId,
                type: ApprovalType.MATERIAL_REQUEST,
                referenceId: materialRequest.id,
                title: `Material request: ${materialRequest.materialName}`,
                description: materialRequest.notes,
                amount: materialRequest.estimatedCost,
                requestedById: user.id,
              },
            })
          : null;
      return { materialRequest, approval };
    });
    if (result.approval) {
      await notifyProjectMembers({
        projectId,
        excludeUserId: user.id,
        type: "approval.requested",
        title: "Material approval requested",
        body: result.approval.title,
        link: `/projects/${projectId}/approvals/${result.approval.id}`,
        onlyRoles: [ProjectRole.HOMEOWNER, ProjectRole.PROJECT_MANAGER],
      });
    }
    return jsonOk(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function materialPatch(
  req: NextRequest,
  context: RouteContext<{ projectId: string; requestId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, requestId } = await context.params;
    await requireProjectPermission(user.id, projectId, "procurement:manage");
    await assertProjectResource("materialRequest", requestId, projectId);
    const data = await parseJson(req, materialStatusSchema);
    const materialRequest = await prisma.materialRequest.update({
      where: { id: requestId },
      data,
    });
    await logActivity({
      projectId,
      actorId: user.id,
      type: "material.updated",
      message: `Updated material request ${materialRequest.materialName} to ${materialRequest.status}`,
      meta: { requestId, status: materialRequest.status },
    });
    return jsonOk({ materialRequest });
  } catch (error) {
    return handleRouteError(error);
  }
}

const expenseCreateSchema = z.object({
  title: z.string().trim().min(1),
  category: enumSchema(ExpenseCategory),
  amount: positiveMoneySchema,
  expenseDate: dateSchema,
  vendor: nullableString,
  description: nullableString,
  receiptKey: z.string().trim().min(1).nullable().optional(),
  receiptUrl: z.string().trim().min(1).nullable().optional(),
  status: enumSchema(ExpenseStatus).default(ExpenseStatus.DRAFT),
});

const expensePatchSchema = expenseCreateSchema.partial();

export async function expensesGet(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "expense:view");
    const status = req.nextUrl.searchParams.get("status");
    const expenses = await prisma.expense.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(status ? { status: status as ExpenseStatus } : {}),
      },
      include: { submittedBy: { select: { id: true, name: true, email: true } } },
      orderBy: { expenseDate: "desc" },
    });
    return jsonOk({ expenses });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function expensesPost(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireAnyProjectPermission(user.id, projectId, ["expense:submit", "expense:manage"]);
    const data = await parseJson(req, expenseCreateSchema);
    const result = await prisma.$transaction(async (tx) => {
      const expense = await tx.expense.create({
        data: { projectId, submittedById: user.id, ...data },
      });
      const approval =
        expense.status === ExpenseStatus.PENDING_APPROVAL
          ? await tx.approval.create({
              data: {
                projectId,
                type: ApprovalType.EXPENSE,
                referenceId: expense.id,
                title: `Expense approval: ${expense.title}`,
                description: expense.description,
                amount: expense.amount,
                requestedById: user.id,
              },
            })
          : null;
      return { expense, approval };
    });
    if (result.approval) {
      await notifyProjectMembers({
        projectId,
        excludeUserId: user.id,
        type: "approval.requested",
        title: "Expense approval requested",
        body: result.approval.title,
        link: `/projects/${projectId}/approvals/${result.approval.id}`,
        onlyRoles: [ProjectRole.HOMEOWNER, ProjectRole.PROJECT_MANAGER],
      });
    }
    return jsonOk(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function expensePatch(
  req: NextRequest,
  context: RouteContext<{ projectId: string; expenseId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, expenseId } = await context.params;
    await requireProjectPermission(user.id, projectId, "expense:manage");
    await assertProjectResource("expense", expenseId, projectId);
    const data = await parseJson(req, expensePatchSchema);
    const expense = await prisma.expense.update({ where: { id: expenseId }, data });
    return jsonOk({ expense });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function expenseDelete(
  _req: NextRequest,
  context: RouteContext<{ projectId: string; expenseId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, expenseId } = await context.params;
    await requireProjectPermission(user.id, projectId, "expense:manage");
    await assertProjectResource("expense", expenseId, projectId);
    const expense = await prisma.expense.update({
      where: { id: expenseId },
      data: { deletedAt: new Date() },
    });
    return jsonOk({ expense });
  } catch (error) {
    return handleRouteError(error);
  }
}

const reportCreateSchema = z.object({
  reportDate: dateSchema,
  workCompleted: z.string().trim().min(1),
  workersPresent: z.coerce.number().int().min(0).default(0),
  materialsReceived: nullableString,
  materialsUsed: nullableString,
  problemsEncountered: nullableString,
  safetyObservations: nullableString,
  notes: nullableString,
});

export async function reportsGet(_req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "report:view");
    const reports = await prisma.dailySiteReport.findMany({
      where: { projectId, deletedAt: null },
      include: {
        submittedBy: { select: { id: true, name: true, email: true } },
        photos: { where: { deletedAt: null } },
      },
      orderBy: { reportDate: "desc" },
    });
    return jsonOk({ reports });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function reportsPost(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "report:create");
    const data = await parseJson(req, reportCreateSchema);
    const report = await prisma.dailySiteReport.create({
      data: { projectId, submittedById: user.id, ...data },
    });
    await logActivity({
      projectId,
      actorId: user.id,
      type: "report.created",
      message: `Submitted daily site report for ${report.reportDate.toISOString().slice(0, 10)}`,
      meta: { reportId: report.id },
    });
    return jsonOk({ report }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

const photoFormSchema = z.object({
  category: enumSchema(PhotoCategory).default(PhotoCategory.OTHER),
  caption: nullableString,
  takenAt: dateSchema.optional(),
  reportId: idSchema.nullable().optional(),
  issueId: idSchema.nullable().optional(),
});

export async function photosGet(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "photo:view");
    const category = req.nextUrl.searchParams.get("category");
    const date = req.nextUrl.searchParams.get("date");
    const takenAtFilter = date
      ? {
          gte: new Date(`${date}T00:00:00.000Z`),
          lt: new Date(`${date}T23:59:59.999Z`),
        }
      : undefined;
    const photos = await prisma.photo.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(category ? { category: category as PhotoCategory } : {}),
        ...(takenAtFilter ? { takenAt: takenAtFilter } : {}),
      },
      include: { uploadedBy: { select: { id: true, name: true, email: true } } },
      orderBy: { takenAt: "desc" },
    });
    return jsonOk({ photos });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function photosPost(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "photo:upload");
    const form = await req.formData();
    const file = getFile(form);
    validateUploadFile(file, ALLOWED_IMAGE_TYPES);
    const data = photoFormSchema.parse({
      category: getString(form, "category") ?? PhotoCategory.OTHER,
      caption: getString(form, "caption") ?? undefined,
      takenAt: getString(form, "takenAt") ?? undefined,
      reportId: getString(form, "reportId") ?? undefined,
      issueId: getString(form, "issueId") ?? undefined,
    });
    if (data.reportId) {
      const report = await prisma.dailySiteReport.findFirst({
        where: { id: data.reportId, projectId, deletedAt: null },
      });
      if (!report) throw new ApiError(422, "Report does not belong to this project");
    }
    if (data.issueId) await assertProjectResource("issue", data.issueId, projectId);
    const stored = await uploadFile(file, `projects/${projectId}/photos`);
    const photo = await prisma.photo.create({
      data: {
        projectId,
        reportId: data.reportId ?? null,
        issueId: data.issueId ?? null,
        category: data.category,
        caption: data.caption ?? null,
        takenAt: data.takenAt ?? new Date(),
        fileKey: stored.key,
        fileUrl: stored.url,
        mimeType: stored.mimeType,
        uploadedById: user.id,
      },
    });
    return jsonOk({ photo }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

const issueCreateSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  location: nullableString,
  category: nullableString,
  severity: enumSchema(IssueSeverity).default(IssueSeverity.MEDIUM),
  assignedToId: idSchema.nullable().optional(),
  dueDate: dateSchema.nullable().optional(),
  status: enumSchema(IssueStatus).default(IssueStatus.OPEN),
  resolution: nullableString,
});

const issuePatchSchema = issueCreateSchema.partial();

export async function issuesGet(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "issue:view");
    const status = req.nextUrl.searchParams.get("status");
    const issues = await prisma.issue.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(status ? { status: status as IssueStatus } : {}),
      },
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        photos: { where: { deletedAt: null } },
      },
      orderBy: { createdAt: "desc" },
    });
    return jsonOk({ issues });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function issuesPost(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "issue:create");
    const data = await parseJson(req, issueCreateSchema);
    const issue = await prisma.issue.create({
      data: { projectId, createdById: user.id, ...data },
    });
    if (issue.assignedToId) {
      await notifyUser({
        userId: issue.assignedToId,
        projectId,
        type: "issue.assigned",
        title: "Issue assigned",
        body: `You were assigned issue: ${issue.title}`,
        link: `/projects/${projectId}/issues/${issue.id}`,
      });
    }
    return jsonOk({ issue }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function issuePatch(
  req: NextRequest,
  context: RouteContext<{ projectId: string; issueId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, issueId } = await context.params;
    await requireProjectPermission(user.id, projectId, "issue:manage");
    const existing = await prisma.issue.findFirst({
      where: { id: issueId, projectId, deletedAt: null },
    });
    if (!existing) throw new ApiError(404, "Record not found");
    const data = await parseJson(req, issuePatchSchema);
    const issue = await prisma.issue.update({ where: { id: issueId }, data });
    if (data.assignedToId && data.assignedToId !== existing.assignedToId) {
      await notifyUser({
        userId: data.assignedToId,
        projectId,
        type: "issue.assigned",
        title: "Issue assigned",
        body: `You were assigned issue: ${issue.title}`,
        link: `/projects/${projectId}/issues/${issue.id}`,
      });
    }
    await logActivity({
      projectId,
      actorId: user.id,
      type: "issue.updated",
      message: `Updated issue ${issue.title}`,
      meta: { issueId, changes: data },
    });
    return jsonOk({ issue });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function approvalsGet(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "approval:view");
    const status = req.nextUrl.searchParams.get("status");
    const approvals = await prisma.approval.findMany({
      where: {
        projectId,
        ...(status ? { status: status as ApprovalStatus } : {}),
      },
      include: {
        requestedBy: { select: { id: true, name: true, email: true } },
        decidedBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return jsonOk({ approvals });
  } catch (error) {
    return handleRouteError(error);
  }
}

const approvalDecisionSchema = z.object({
  status: z.enum([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED]),
  comment: z.string().trim().min(1).nullable().optional(),
});

export async function approvalPatch(
  req: NextRequest,
  context: RouteContext<{ projectId: string; approvalId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, approvalId } = await context.params;
    await requireProjectPermission(user.id, projectId, "approval:decide");
    const data = await parseJson(req, approvalDecisionSchema);
    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.approval.findFirst({ where: { id: approvalId, projectId } });
      if (!current) throw new ApiError(404, "Approval not found");
      if (current.status !== ApprovalStatus.PENDING) {
        throw new ApiError(409, "Approval has already been decided");
      }
      const approval = await tx.approval.update({
        where: { id: approvalId },
        data: {
          status: data.status,
          comment: data.comment ?? null,
          decidedById: user.id,
          decidedAt: new Date(),
        },
      });
      if (approval.type === ApprovalType.EXPENSE) {
        await tx.expense.updateMany({
          where: { id: approval.referenceId, projectId },
          data: {
            status:
              data.status === ApprovalStatus.APPROVED
                ? ExpenseStatus.APPROVED
                : ExpenseStatus.REJECTED,
          },
        });
      }
      if (approval.type === ApprovalType.MATERIAL_REQUEST) {
        await tx.materialRequest.updateMany({
          where: { id: approval.referenceId, projectId },
          data: {
            status:
              data.status === ApprovalStatus.APPROVED
                ? MaterialRequestStatus.APPROVED
                : MaterialRequestStatus.CANCELLED,
          },
        });
      }
      return approval;
    });
    await notifyUser({
      userId: result.requestedById,
      projectId,
      type: "approval.decided",
      title: `Approval ${result.status.toLowerCase()}`,
      body: result.title,
      link: `/projects/${projectId}/approvals/${result.id}`,
    });
    await logActivity({
      projectId,
      actorId: user.id,
      type: "approval.decided",
      message: `${result.status.toLowerCase()} approval: ${result.title}`,
      meta: { approvalId, status: result.status },
    });
    return jsonOk({ approval: result });
  } catch (error) {
    return handleRouteError(error);
  }
}

const documentFormSchema = z.object({
  name: z.string().trim().min(1).optional(),
  category: enumSchema(DocumentCategory).default(DocumentCategory.OTHER),
});

export async function documentsGet(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "document:view");
    const category = req.nextUrl.searchParams.get("category");
    const documents = await prisma.document.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(category ? { category: category as DocumentCategory } : {}),
      },
      include: { uploadedBy: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });
    return jsonOk({ documents });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function documentsPost(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "document:manage");
    const form = await req.formData();
    const file = getFile(form);
    validateUploadFile(file, ALLOWED_DOCUMENT_TYPES);
    const data = documentFormSchema.parse({
      name: getString(form, "name") ?? file.name,
      category: getString(form, "category") ?? DocumentCategory.OTHER,
    });
    const stored = await uploadFile(file, `projects/${projectId}/documents`);
    const document = await prisma.document.create({
      data: {
        projectId,
        name: data.name ?? file.name,
        category: data.category,
        fileKey: stored.key,
        fileUrl: stored.url,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        uploadedById: user.id,
      },
    });
    return jsonOk({ document }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function documentDelete(
  _req: NextRequest,
  context: RouteContext<{ projectId: string; documentId: string }>
) {
  try {
    const user = await requireUser();
    const { projectId, documentId } = await context.params;
    await requireProjectPermission(user.id, projectId, "document:manage");
    await assertProjectResource("document", documentId, projectId);
    const document = await prisma.document.update({
      where: { id: documentId },
      data: { deletedAt: new Date() },
    });
    return jsonOk({ document });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function activitiesGet(req: NextRequest, context: RouteContext<{ projectId: string }>) {
  try {
    const user = await requireUser();
    const { projectId } = await context.params;
    await requireProjectPermission(user.id, projectId, "project:view");
    const { page, pageSize, skip, take } = parsePagination(req.nextUrl);
    const [activities, total] = await Promise.all([
      prisma.activity.findMany({
        where: { projectId },
        include: { actor: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.activity.count({ where: { projectId } }),
    ]);
    return jsonOk({ activities, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function notificationsGet(req: NextRequest) {
  try {
    const user = await requireUser();
    const unreadOnly = req.nextUrl.searchParams.get("unread") === "true";
    const { page, pageSize, skip, take } = parsePagination(req.nextUrl);
    const where = { userId: user.id, ...(unreadOnly ? { readAt: null } : {}) };
    const [notifications, total, unread] = await Promise.all([
      prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return jsonOk({ notifications, unread, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}

const notificationPatchSchema = z
  .object({
    ids: z.array(idSchema).min(1).optional(),
    all: z.boolean().optional(),
  })
  .refine((data) => data.all || data.ids, "ids or all is required");

export async function notificationsPatch(req: NextRequest) {
  try {
    const user = await requireUser();
    const data = await parseJson(req, notificationPatchSchema);
    const result = await prisma.notification.updateMany({
      where: {
        userId: user.id,
        readAt: null,
        ...(data.all ? {} : { id: { in: data.ids } }),
      },
      data: { readAt: new Date() },
    });
    return jsonOk({ updated: result.count });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function fileGet(_req: NextRequest, context: RouteContext<{ key: string[] }>) {
  try {
    const user = await requireUser();
    const { key } = await context.params;
    const fileKey = key.join("/");
    const projectId = /^projects\/([^/]+)\//.exec(fileKey)?.[1];
    if (projectId) {
      await requireProjectPermission(user.id, projectId, "project:view");
    }
    const file = await getStorage().read(fileKey);
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "content-type": mimeFromKey(fileKey),
        "content-length": String(file.length),
        "cache-control": "private, max-age=300",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Invalid file key") {
      return handleRouteError(new ApiError(400, "Invalid file key"));
    }
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return handleRouteError(new ApiError(404, "File not found"));
    }
    return handleRouteError(error);
  }
}
