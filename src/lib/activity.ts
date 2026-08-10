import { prisma } from "@/lib/db";

export async function logActivity(opts: {
  projectId: string;
  actorId?: string | null;
  type: string;
  message: string;
  meta?: Record<string, unknown>;
}) {
  return prisma.activity.create({
    data: {
      projectId: opts.projectId,
      actorId: opts.actorId || null,
      type: opts.type,
      message: opts.message,
      meta: opts.meta as object | undefined,
    },
  });
}

export async function notifyUser(opts: {
  userId: string;
  projectId?: string;
  organizationId?: string;
  type: string;
  title: string;
  body: string;
  link?: string;
}) {
  return prisma.notification.create({
    data: {
      userId: opts.userId,
      projectId: opts.projectId,
      organizationId: opts.organizationId,
      type: opts.type,
      title: opts.title,
      body: opts.body,
      link: opts.link,
    },
  });
}

export async function notifyProjectMembers(opts: {
  projectId: string;
  excludeUserId?: string;
  type: string;
  title: string;
  body: string;
  link?: string;
  onlyRoles?: string[];
}) {
  const members = await prisma.projectMember.findMany({
    where: {
      projectId: opts.projectId,
      ...(opts.onlyRoles ? { role: { in: opts.onlyRoles as never[] } } : {}),
    },
  });
  const targets = members.filter((m) => m.userId !== opts.excludeUserId);
  if (targets.length === 0) return [];
  return prisma.notification.createMany({
    data: targets.map((m) => ({
      userId: m.userId,
      projectId: opts.projectId,
      type: opts.type,
      title: opts.title,
      body: opts.body,
      link: opts.link,
    })),
  });
}
