import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { getDashboardData } from "@/services/dashboard";

async function getSeededProject() {
  const org = await prisma.organization.findUnique({
    where: { slug: "greenbuild" },
  });
  expect(org, "Run `npm run db:seed` before integration tests").not.toBeNull();

  const project = await prisma.project.findFirst({
    where: {
      organizationId: org!.id,
      name: "Green Valley Residence",
      deletedAt: null,
    },
    include: {
      members: true,
    },
  });
  expect(project, "Seeded Green Valley Residence project is missing").not.toBeNull();

  return project!;
}

describe("seeded auth and dashboard data", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("verifies the seeded project budget and membership", async () => {
    const project = await getSeededProject();

    expect(Number(project.budget.toString())).toBe(4_500_000);
    expect(project.location).toBe("Hyderabad, Telangana");
    expect(project.projectType).toBe("Residential House");
    expect(project.members).toHaveLength(4);
  });

  it("returns real dashboard progress and health status from the seeded DB", async () => {
    const project = await getSeededProject();
    const dashboard = await getDashboardData(project.id);

    expect(dashboard).not.toBeNull();
    expect(dashboard!.project.budget).toBe(4_500_000);
    expect(dashboard!.progress).toBeGreaterThan(0);
    expect(dashboard!.budgetSummary.actualSpend).toBe(2_850_000);
    expect(["HEALTHY", "AT_RISK", "CRITICAL"]).toContain(dashboard!.health.status);
    expect(dashboard!.health.score).toBeGreaterThanOrEqual(0);
    expect(dashboard!.health.reasons.length).toBeGreaterThan(0);
  });
});
