import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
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
  OrgRole,
  PhotoCategory,
  Priority,
  ProjectRole,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
} from "../src/generated/prisma/client";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const DEMO_PASSWORD = "Demo@1234";
const DEMO_EMAILS = [
  "homeowner@greenbuild.demo",
  "contractor@greenbuild.demo",
  "pm@greenbuild.demo",
  "engineer@greenbuild.demo",
];

function date(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function money(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

async function writeUpload(key: string, buffer: Buffer) {
  const root = path.resolve(process.env.STORAGE_LOCAL_PATH || "./storage/uploads");
  const fullPath = path.join(root, key);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, buffer);
}

async function clearExistingDemoData() {
  const existingOrg = await prisma.organization.findUnique({
    where: { slug: "greenbuild" },
    include: { projects: { select: { id: true } } },
  });

  await prisma.notification.deleteMany({
    where: {
      user: {
        email: { in: DEMO_EMAILS },
      },
    },
  });

  if (!existingOrg) return;

  const projectIds = existingOrg.projects.map((project) => project.id);
  await prisma.notification.deleteMany({
    where: {
      OR: [
        { organizationId: existingOrg.id },
        projectIds.length > 0 ? { projectId: { in: projectIds } } : { id: "__none__" },
      ],
    },
  });

  await prisma.organization.delete({
    where: { id: existingOrg.id },
  });
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }

  await clearExistingDemoData();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const homeowner = await prisma.user.upsert({
    where: { email: "homeowner@greenbuild.demo" },
    update: {
      passwordHash,
      name: "Priya Sharma",
      phone: "+91 98765 12001",
      deletedAt: null,
    },
    create: {
      email: "homeowner@greenbuild.demo",
      passwordHash,
      name: "Priya Sharma",
      phone: "+91 98765 12001",
    },
  });

  const contractor = await prisma.user.upsert({
    where: { email: "contractor@greenbuild.demo" },
    update: {
      passwordHash,
      name: "Rahul Mehta",
      phone: "+91 98765 12002",
      deletedAt: null,
    },
    create: {
      email: "contractor@greenbuild.demo",
      passwordHash,
      name: "Rahul Mehta",
      phone: "+91 98765 12002",
    },
  });

  const projectManager = await prisma.user.upsert({
    where: { email: "pm@greenbuild.demo" },
    update: {
      passwordHash,
      name: "Ananya Reddy",
      phone: "+91 98765 12003",
      deletedAt: null,
    },
    create: {
      email: "pm@greenbuild.demo",
      passwordHash,
      name: "Ananya Reddy",
      phone: "+91 98765 12003",
    },
  });

  const siteEngineer = await prisma.user.upsert({
    where: { email: "engineer@greenbuild.demo" },
    update: {
      passwordHash,
      name: "Vikram Singh",
      phone: "+91 98765 12004",
      deletedAt: null,
    },
    create: {
      email: "engineer@greenbuild.demo",
      passwordHash,
      name: "Vikram Singh",
      phone: "+91 98765 12004",
    },
  });

  const org = await prisma.organization.create({
    data: {
      name: "GreenBuild Constructions",
      slug: "greenbuild",
      members: {
        create: [
          { userId: homeowner.id, role: OrgRole.ORG_OWNER },
          { userId: contractor.id, role: OrgRole.ORG_ADMIN },
          { userId: projectManager.id, role: OrgRole.ORG_ADMIN },
          { userId: siteEngineer.id, role: OrgRole.ORG_MEMBER },
        ],
      },
    },
  });

  const project = await prisma.project.create({
    data: {
      organizationId: org.id,
      name: "Green Valley Residence",
      projectType: "Residential House",
      location: "Hyderabad, Telangana",
      description:
        "Demo residential villa project covering civil, MEP, interiors, procurement, approvals, and site operations.",
      startDate: date("2026-06-01"),
      expectedCompletionDate: date("2026-12-31"),
      budget: 4_500_000,
      status: ProjectStatus.IN_PROGRESS,
      ownerUserId: homeowner.id,
      contractorUserId: contractor.id,
      projectManagerUserId: projectManager.id,
      createdById: contractor.id,
      members: {
        create: [
          { userId: homeowner.id, role: ProjectRole.HOMEOWNER },
          { userId: contractor.id, role: ProjectRole.CONTRACTOR },
          { userId: projectManager.id, role: ProjectRole.PROJECT_MANAGER },
          { userId: siteEngineer.id, role: ProjectRole.SITE_ENGINEER },
        ],
      },
    },
  });

  const phases = await Promise.all(
    ["Foundation", "Structure", "Brickwork", "MEP", "Finishing"].map((name, index) =>
      prisma.projectPhase.create({
        data: {
          projectId: project.id,
          name,
          sortOrder: index + 1,
        },
      })
    )
  );
  const phaseByName = Object.fromEntries(phases.map((phase) => [phase.name, phase]));

  const materialRows = [
    { name: "Cement", unit: "bags" },
    { name: "Steel", unit: "kg" },
    { name: "Sand", unit: "cft" },
    { name: "Bricks", unit: "nos" },
    { name: "Tiles", unit: "sqft" },
    { name: "Electrical cable", unit: "m" },
    { name: "Plumbing materials", unit: "set" },
    { name: "Paint", unit: "litre" },
  ];

  await prisma.material.createMany({
    data: materialRows.map((material) => ({
      organizationId: org.id,
      ...material,
    })),
  });

  const materials = await prisma.material.findMany({
    where: { organizationId: org.id },
  });
  const materialByName = Object.fromEntries(materials.map((material) => [material.name, material]));

  const boqRows = [
    { item: "Site clearing and layout", category: BoqCategory.CIVIL, unit: "sqft", quantity: 2400, rate: 18, actual: 46_500 },
    { item: "Excavation for foundation", category: BoqCategory.CIVIL, unit: "cum", quantity: 185, rate: 620, actual: 121_000 },
    { item: "PCC below footing", category: BoqCategory.CIVIL, unit: "cum", quantity: 42, rate: 5200, actual: 218_400 },
    { item: "RCC footings and columns", category: BoqCategory.CIVIL, unit: "cum", quantity: 78, rate: 7800, actual: 628_000 },
    { item: "Waterproofing foundation", category: BoqCategory.CIVIL, unit: "sqft", quantity: 1600, rate: 62, actual: 0 },
    { item: "Ground floor slab concrete", category: BoqCategory.CIVIL, unit: "cum", quantity: 68, rate: 8200, actual: 573_000 },
    { item: "First floor slab concrete", category: BoqCategory.CIVIL, unit: "cum", quantity: 64, rate: 8300, actual: 0 },
    { item: "Structural steel reinforcement", category: BoqCategory.CIVIL, unit: "kg", quantity: 31_500, rate: 68, actual: 2_205_000 },
    { item: "AAC block masonry external", category: BoqCategory.CIVIL, unit: "sqft", quantity: 4800, rate: 145, actual: 688_000 },
    { item: "Internal partition brickwork", category: BoqCategory.CIVIL, unit: "sqft", quantity: 3900, rate: 132, actual: 0 },
    { item: "Internal plastering", category: BoqCategory.CIVIL, unit: "sqft", quantity: 8200, rate: 48, actual: 0 },
    { item: "External plastering", category: BoqCategory.CIVIL, unit: "sqft", quantity: 5100, rate: 58, actual: 0 },
    { item: "Main DB and earthing", category: BoqCategory.ELECTRICAL, unit: "lot", quantity: 1, rate: 145000, actual: 0 },
    { item: "Concealed conduit laying", category: BoqCategory.ELECTRICAL, unit: "m", quantity: 1850, rate: 52, actual: 94_000 },
    { item: "Copper wiring", category: BoqCategory.ELECTRICAL, unit: "m", quantity: 3200, rate: 84, actual: 0 },
    { item: "Switches and sockets", category: BoqCategory.ELECTRICAL, unit: "nos", quantity: 145, rate: 650, actual: 0 },
    { item: "LED lighting fixtures", category: BoqCategory.ELECTRICAL, unit: "nos", quantity: 58, rate: 1450, actual: 0 },
    { item: "CPVC concealed plumbing", category: BoqCategory.PLUMBING, unit: "m", quantity: 720, rate: 190, actual: 128_000 },
    { item: "Underground drainage lines", category: BoqCategory.PLUMBING, unit: "m", quantity: 210, rate: 420, actual: 91_500 },
    { item: "Overhead water tank setup", category: BoqCategory.PLUMBING, unit: "lot", quantity: 1, rate: 85000, actual: 0 },
    { item: "Vitrified tile flooring", category: BoqCategory.FLOORING, unit: "sqft", quantity: 3350, rate: 155, actual: 0 },
    { item: "Anti-skid toilet tiles", category: BoqCategory.FLOORING, unit: "sqft", quantity: 620, rate: 175, actual: 0 },
    { item: "Granite staircase", category: BoqCategory.FLOORING, unit: "sqft", quantity: 420, rate: 285, actual: 0 },
    { item: "Interior putty and primer", category: BoqCategory.PAINTING, unit: "sqft", quantity: 9400, rate: 24, actual: 0 },
    { item: "Premium interior paint", category: BoqCategory.PAINTING, unit: "sqft", quantity: 9400, rate: 36, actual: 0 },
    { item: "Weatherproof exterior paint", category: BoqCategory.PAINTING, unit: "sqft", quantity: 5100, rate: 42, actual: 0 },
    { item: "Main door teak frame", category: BoqCategory.WOODWORK, unit: "nos", quantity: 1, rate: 95000, actual: 0 },
    { item: "Bedroom wardrobes", category: BoqCategory.WOODWORK, unit: "sqft", quantity: 520, rate: 1450, actual: 0 },
    { item: "Modular kitchen cabinets", category: BoqCategory.KITCHEN, unit: "sqft", quantity: 280, rate: 1650, actual: 0 },
    { item: "Kitchen countertop granite", category: BoqCategory.KITCHEN, unit: "rft", quantity: 48, rate: 4200, actual: 0 },
    { item: "Sanitary fixtures", category: BoqCategory.SANITARY, unit: "set", quantity: 5, rate: 38000, actual: 0 },
    { item: "Bathroom CP fittings", category: BoqCategory.SANITARY, unit: "set", quantity: 5, rate: 24000, actual: 0 },
    { item: "Skilled masonry labour", category: BoqCategory.LABOUR, unit: "day", quantity: 420, rate: 950, actual: 418_000 },
    { item: "Site safety and housekeeping", category: BoqCategory.MISCELLANEOUS, unit: "month", quantity: 7, rate: 18000, actual: 54_000 },
  ];

  await prisma.boqItem.createMany({
    data: boqRows.map(({ rate, actual = 0, ...row }) => {
      const estimatedAmount = money(row.quantity * rate);
      const actualAmount = money(actual);
      return {
        projectId: project.id,
        item: row.item,
        category: row.category,
        unit: row.unit,
        quantity: row.quantity,
        estimatedRate: rate,
        estimatedAmount,
        actualAmount,
        variance: money(actualAmount - estimatedAmount),
      };
    }),
  });

  const tasks = [
    ["Site survey and benchmarks", "Foundation", homeowner.id, "2026-06-01", "2026-06-04", TaskPriority.MEDIUM, TaskStatus.COMPLETED, 100],
    ["Temporary site utilities", "Foundation", contractor.id, "2026-06-02", "2026-06-06", TaskPriority.MEDIUM, TaskStatus.COMPLETED, 100],
    ["Foundation excavation", "Foundation", siteEngineer.id, "2026-06-05", "2026-06-15", TaskPriority.HIGH, TaskStatus.COMPLETED, 100],
    ["Footing reinforcement inspection", "Foundation", projectManager.id, "2026-06-16", "2026-06-20", TaskPriority.HIGH, TaskStatus.COMPLETED, 100],
    ["PCC and footing concrete", "Foundation", contractor.id, "2026-06-21", "2026-06-28", TaskPriority.HIGH, TaskStatus.COMPLETED, 90],
    ["Pedestal waterproofing", "Foundation", siteEngineer.id, "2026-06-29", "2026-07-05", TaskPriority.MEDIUM, TaskStatus.IN_PROGRESS, 85],
    ["Ground floor column casting", "Structure", contractor.id, "2026-07-01", "2026-07-12", TaskPriority.HIGH, TaskStatus.IN_PROGRESS, 80],
    ["Ground floor slab shuttering", "Structure", siteEngineer.id, "2026-07-10", "2026-07-22", TaskPriority.HIGH, TaskStatus.IN_PROGRESS, 75],
    ["Column marking gridlines", "Structure", siteEngineer.id, "2026-07-18", "2026-07-25", TaskPriority.MEDIUM, TaskStatus.IN_PROGRESS, 75],
    ["Ground floor slab pour", "Structure", contractor.id, "2026-07-24", "2026-08-05", TaskPriority.CRITICAL, TaskStatus.IN_PROGRESS, 70],
    ["Staircase waist slab", "Structure", contractor.id, "2026-08-01", "2026-08-14", TaskPriority.HIGH, TaskStatus.IN_PROGRESS, 70],
    ["External wall masonry", "Brickwork", contractor.id, "2026-07-28", "2026-08-18", TaskPriority.HIGH, TaskStatus.IN_PROGRESS, 65],
    ["Internal partition masonry", "Brickwork", siteEngineer.id, "2026-08-04", "2026-08-26", TaskPriority.MEDIUM, TaskStatus.IN_PROGRESS, 65],
    ["Lintel and chajja work", "Brickwork", contractor.id, "2026-08-08", "2026-08-30", TaskPriority.MEDIUM, TaskStatus.IN_PROGRESS, 60],
    ["Door frame fixing", "Brickwork", siteEngineer.id, "2026-08-12", "2026-09-02", TaskPriority.MEDIUM, TaskStatus.NOT_STARTED, 60],
    ["MEP slab sleeves", "MEP", siteEngineer.id, "2026-07-24", "2026-08-02", TaskPriority.CRITICAL, TaskStatus.BLOCKED, 55],
    ["Electrical conduit first fix", "MEP", siteEngineer.id, "2026-07-30", "2026-08-06", TaskPriority.HIGH, TaskStatus.IN_PROGRESS, 55],
    ["Plumbing pressure test", "MEP", contractor.id, "2026-08-01", "2026-08-08", TaskPriority.HIGH, TaskStatus.BLOCKED, 50],
    ["Main DB wall chase", "MEP", siteEngineer.id, "2026-08-10", "2026-08-24", TaskPriority.MEDIUM, TaskStatus.NOT_STARTED, 45],
    ["Toilet waterproofing", "Finishing", contractor.id, "2026-09-01", "2026-09-15", TaskPriority.HIGH, TaskStatus.NOT_STARTED, 40],
    ["Floor tile procurement lock", "Finishing", projectManager.id, "2026-08-12", "2026-08-28", TaskPriority.MEDIUM, TaskStatus.IN_PROGRESS, 35],
    ["Interior plaster mockup", "Finishing", siteEngineer.id, "2026-08-20", "2026-09-05", TaskPriority.MEDIUM, TaskStatus.NOT_STARTED, 30],
    ["Paint shade selection", "Finishing", homeowner.id, "2026-09-01", "2026-09-12", TaskPriority.LOW, TaskStatus.NOT_STARTED, 25],
    ["Final punch list template", "Finishing", projectManager.id, "2026-11-20", "2026-12-05", TaskPriority.LOW, TaskStatus.NOT_STARTED, 20],
  ] as const;

  await prisma.task.createMany({
    data: tasks.map(([name, phaseName, assignedToId, startDate, dueDate, priority, status, completionPercent]) => ({
      projectId: project.id,
      phaseId: phaseByName[phaseName].id,
      name,
      description: `${name} for the Green Valley Residence demo schedule.`,
      assignedToId,
      startDate: date(startDate),
      dueDate: date(dueDate),
      priority,
      status,
      completionPercent,
      createdById: projectManager.id,
    })),
  });

  await prisma.milestone.createMany({
    data: [
      ["Foundation Complete", "Footings, pedestals, and waterproofing completed", "2026-07-10", "2026-07-12", MilestoneStatus.COMPLETED, 100],
      ["Ground Floor Slab Complete", "Ground floor slab cast and cured", "2026-08-10", null, MilestoneStatus.IN_PROGRESS, 70],
      ["First Floor Structure Complete", "Columns, beams, and slab for first floor", "2026-09-05", null, MilestoneStatus.NOT_STARTED, 25],
      ["Brickwork Complete", "External and internal masonry completed", "2026-09-30", null, MilestoneStatus.NOT_STARTED, 15],
      ["MEP First Fix Complete", "Electrical and plumbing first fix completed", "2026-10-20", null, MilestoneStatus.NOT_STARTED, 10],
      ["Plastering Complete", "Internal and external plastering completed", "2026-11-10", null, MilestoneStatus.NOT_STARTED, 0],
      ["Finishing Complete", "Flooring, painting, fixtures, and woodwork completed", "2026-12-20", null, MilestoneStatus.NOT_STARTED, 0],
      ["Final Inspection", "Client walkthrough and final statutory checks", "2026-12-31", null, MilestoneStatus.NOT_STARTED, 0],
    ].map(([name, description, targetDate, actualDate, status, completionPercent]) => ({
      projectId: project.id,
      name: String(name),
      description: String(description),
      targetDate: date(String(targetDate)),
      actualDate: actualDate ? date(String(actualDate)) : null,
      status: status as MilestoneStatus,
      completionPercent: Number(completionPercent),
    })),
  });

  const materialRequests = [
    ["Cement", 550, "bags", "2026-07-18", contractor.id, Priority.HIGH, MaterialRequestStatus.DELIVERED, 242_000, "Delivered for foundation and slab pours."],
    ["Steel", 8500, "kg", "2026-07-25", contractor.id, Priority.CRITICAL, MaterialRequestStatus.DELIVERED, 586_500, "Primary reinforcement lot received."],
    ["Sand", 1200, "cft", "2026-08-01", siteEngineer.id, Priority.HIGH, MaterialRequestStatus.DELAYED, 78_000, "River sand truck delayed at quarry weighbridge."],
    ["Bricks", 24000, "nos", "2026-08-04", siteEngineer.id, Priority.HIGH, MaterialRequestStatus.DELAYED, 216_000, "Second truck pending dispatch."],
    ["Electrical cable", 1100, "m", "2026-08-18", siteEngineer.id, Priority.MEDIUM, MaterialRequestStatus.ORDERED, 126_500, "For first fix MEP work."],
    ["Plumbing materials", 1, "set", "2026-08-20", contractor.id, Priority.MEDIUM, MaterialRequestStatus.APPROVED, 185_000, "CPVC, valves, traps and sleeves."],
    ["Tiles", 1600, "sqft", "2026-09-15", homeowner.id, Priority.MEDIUM, MaterialRequestStatus.REQUESTED, 248_000, "Homeowner reviewing finish options."],
    ["Paint", 360, "litre", "2026-10-20", projectManager.id, Priority.LOW, MaterialRequestStatus.REQUESTED, 96_000, "Primer and first coat material."],
    ["Cement", 350, "bags", "2026-08-28", contractor.id, Priority.MEDIUM, MaterialRequestStatus.APPROVED, 154_000, "Upcoming plastering requirement."],
    ["Steel", 2200, "kg", "2026-08-30", siteEngineer.id, Priority.MEDIUM, MaterialRequestStatus.ORDERED, 154_000, "Staircase and chajja reinforcement."],
    ["Plumbing materials", 1, "set", "2026-09-05", siteEngineer.id, Priority.MEDIUM, MaterialRequestStatus.PARTIALLY_DELIVERED, 74_000, "Drainage fittings received, CP fittings pending."],
    ["Tiles", 700, "sqft", "2026-10-01", homeowner.id, Priority.LOW, MaterialRequestStatus.REQUESTED, 108_500, "Anti-skid bathroom tile lot."],
  ] as const;

  await prisma.materialRequest.createMany({
    data: materialRequests.map(([materialName, quantity, unit, requiredDate, requestedById, priority, status, estimatedCost, notes]) => ({
      projectId: project.id,
      materialId: materialByName[materialName].id,
      materialName,
      quantity,
      unit,
      requiredDate: date(requiredDate),
      requestedById,
      priority,
      status,
      estimatedCost,
      notes,
    })),
  });

  await prisma.expense.createMany({
    data: [
      ["Cement and aggregate purchase", ExpenseCategory.MATERIAL, 620_000, "2026-06-18", "Sree Balaji Traders", ExpenseStatus.APPROVED, contractor.id],
      ["Steel procurement first lot", ExpenseCategory.MATERIAL, 760_000, "2026-06-25", "Hyderabad Steel Mart", ExpenseStatus.APPROVED, contractor.id],
      ["Foundation labour wages", ExpenseCategory.LABOUR, 340_000, "2026-07-02", "Lakshmi Labour Works", ExpenseStatus.APPROVED, siteEngineer.id],
      ["RMC concrete pours", ExpenseCategory.MATERIAL, 420_000, "2026-07-12", "ReadyMix Hyderabad", ExpenseStatus.APPROVED, contractor.id],
      ["Masonry labour advance", ExpenseCategory.LABOUR, 260_000, "2026-07-28", "Sri Sai Masonry Team", ExpenseStatus.APPROVED, siteEngineer.id],
      ["Electrical conduit materials", ExpenseCategory.MATERIAL, 180_000, "2026-08-03", "Prakash Electricals", ExpenseStatus.APPROVED, contractor.id],
      ["Contractor running bill 01", ExpenseCategory.CONTRACTOR, 270_000, "2026-08-05", "Mehta BuildWorks", ExpenseStatus.APPROVED, contractor.id],
      ["Tiles booking advance", ExpenseCategory.MATERIAL, 310_000, "2026-08-07", "Kajaria Studio Hyderabad", ExpenseStatus.PENDING_APPROVAL, projectManager.id],
      ["Sanitary fixtures quotation", ExpenseCategory.MATERIAL, 185_000, "2026-08-08", "Cera Bath Gallery", ExpenseStatus.PENDING_APPROVAL, projectManager.id],
      ["Paint vendor advance", ExpenseCategory.MATERIAL, 125_000, "2026-08-09", "Asian Paints Dealer", ExpenseStatus.PENDING_APPROVAL, contractor.id],
    ].map(([title, category, amount, expenseDate, vendor, status, submittedById]) => ({
      projectId: project.id,
      title: String(title),
      category: category as ExpenseCategory,
      amount: Number(amount),
      expenseDate: date(String(expenseDate)),
      vendor: String(vendor),
      description: `${title} for Green Valley Residence.`,
      submittedById: String(submittedById),
      status: status as ExpenseStatus,
    })),
  });

  await prisma.issue.createMany({
    data: [
      ["Honeycombing at grid B3 column", "Surface honeycombing observed after deshuttering; needs repair method statement.", "Ground floor grid B3", "Concrete quality", IssueSeverity.CRITICAL, IssueStatus.OPEN, "2026-08-07", contractor.id, projectManager.id, null],
      ["Sand delivery shortfall", "Delivered quantity appears 140 cft short against challan.", "Material yard", "Procurement", IssueSeverity.HIGH, IssueStatus.IN_PROGRESS, "2026-08-06", siteEngineer.id, contractor.id, null],
      ["Water seepage near sump", "Minor seepage visible after overnight rain.", "Sump pit", "Waterproofing", IssueSeverity.HIGH, IssueStatus.ASSIGNED, "2026-08-08", contractor.id, siteEngineer.id, null],
      ["Neighbour boundary dust complaint", "Adjacent homeowner requested better dust screens.", "East boundary", "Safety", IssueSeverity.MEDIUM, IssueStatus.OPEN, "2026-08-11", homeowner.id, projectManager.id, null],
      ["MEP sleeve clash", "Two plumbing sleeves conflict with electrical conduit route.", "First floor toilet", "Coordination", IssueSeverity.MEDIUM, IssueStatus.IN_PROGRESS, "2026-08-16", siteEngineer.id, projectManager.id, null],
      ["Temporary lighting insufficient", "Evening work zone requires two more flood lights.", "North driveway", "Safety", IssueSeverity.LOW, IssueStatus.RESOLVED, "2026-08-03", siteEngineer.id, contractor.id, "Additional lights installed."],
      ["Rebar cover blocks missing", "Cover blocks not placed consistently near stair waist slab.", "Staircase", "Quality", IssueSeverity.MEDIUM, IssueStatus.CLOSED, "2026-08-02", projectManager.id, siteEngineer.id, "Corrected before pour."],
      ["Tile selection pending", "Homeowner decision needed to release tile purchase order.", "Finishes", "Client approval", IssueSeverity.LOW, IssueStatus.OPEN, "2026-09-01", projectManager.id, homeowner.id, null],
    ].map(([title, description, location, category, severity, status, dueDate, createdById, assignedToId, resolution]) => ({
      projectId: project.id,
      title: String(title),
      description: String(description),
      location: String(location),
      category: String(category),
      severity: severity as IssueSeverity,
      status: status as IssueStatus,
      dueDate: date(String(dueDate)),
      createdById: String(createdById),
      assignedToId: String(assignedToId),
      resolution: resolution ? String(resolution) : null,
    })),
  });

  await prisma.approval.createMany({
    data: [
      [ApprovalType.EXPENSE, "expense-tiles-booking", "Approve tiles booking advance", "Release advance to lock selected living room tile batch.", 310_000, ApprovalStatus.PENDING, projectManager.id, null, null, null],
      [ApprovalType.EXPENSE, "expense-sanitary-fixtures", "Approve sanitary fixtures", "Approve premium fixtures within BOQ allowance.", 185_000, ApprovalStatus.PENDING, contractor.id, null, null, null],
      [ApprovalType.MATERIAL_REQUEST, "material-electrical-cable", "Approve electrical cable order", "Copper cable order for MEP first fix.", 126_500, ApprovalStatus.APPROVED, siteEngineer.id, projectManager.id, "2026-08-04", "Approved with Finolex equivalent allowed."],
      [ApprovalType.CHANGE_REQUEST, "change-kitchen-island", "Kitchen island layout change", "Homeowner requested wider island counter and additional plug points.", 95_000, ApprovalStatus.PENDING, homeowner.id, null, null, null],
      [ApprovalType.EXPENSE, "expense-rmc-pours", "RMC concrete pour invoice", "Approve RMC invoice after cube test report review.", 420_000, ApprovalStatus.APPROVED, contractor.id, homeowner.id, "2026-07-16", "Approved after PM verification."],
      [ApprovalType.MATERIAL_REQUEST, "material-imported-faucets", "Imported faucet upgrade", "Upgrade exceeded allowance and lead time.", 74_000, ApprovalStatus.REJECTED, homeowner.id, projectManager.id, "2026-07-30", "Rejected due to delivery risk."],
    ].map(([type, referenceId, title, description, amount, status, requestedById, decidedById, decidedAt, comment]) => ({
      projectId: project.id,
      type: type as ApprovalType,
      referenceId: String(referenceId),
      title: String(title),
      description: String(description),
      amount: Number(amount),
      status: status as ApprovalStatus,
      requestedById: String(requestedById),
      decidedById: decidedById ? String(decidedById) : null,
      decidedAt: decidedAt ? date(String(decidedAt)) : null,
      comment: comment ? String(comment) : null,
    })),
  });

  const reports = await Promise.all(
    ([
      ["2026-06-15", "Excavation completed in west footing line; soil disposal continued.", 18, "Survey pegs reset after rain.", "No incidents. Barricades checked."],
      ["2026-06-22", "PCC completed below main footings.", 22, "Cement and aggregate received.", "Mixer guard inspected."],
      ["2026-06-29", "Footing reinforcement tying and shuttering in progress.", 28, "Steel lot checked against test certificates.", "Workers reminded about gloves."],
      ["2026-07-06", "Footing concrete pour completed for grids A to D.", 32, "RMC trucks completed without rejection.", "Cube samples stored safely."],
      ["2026-07-13", "Column starter bars fixed and waterproofing primer applied.", 25, "Waterproofing drums received.", "No unsafe conditions observed."],
      ["2026-07-20", "Ground floor column casting started.", 34, "Steel cover blocks used.", "Harness required near open edges."],
      ["2026-07-27", "Slab shuttering and beam bottom alignment checked.", 36, "Shuttering oil consumed.", "Open edges barricaded."],
      ["2026-08-03", "MEP sleeve marking completed; conduit chase samples reviewed.", 31, "Electrical conduit bundles received.", "Temporary lighting improved."],
      ["2026-08-07", "Masonry started along east elevation; material shortfall noted.", 29, "Bricks first truck unloaded.", "Dust netting added on east side."],
      ["2026-08-10", "Slab pour preparation, rebar cover verification, and site cleaning completed.", 33, "Sand delayed; alternate vendor contacted.", "Toolbox talk on concrete pour safety."],
    ] as const).map(([reportDate, workCompleted, workersPresent, materialsReceived, safetyObservations]) =>
      prisma.dailySiteReport.create({
        data: {
          projectId: project.id,
          reportDate: date(reportDate),
          workCompleted,
          workersPresent: Number(workersPresent),
          materialsReceived,
          materialsUsed: "Cement, steel, sand, aggregates, shuttering oil, binding wire.",
          problemsEncountered: reportDate === "2026-08-07" ? "Brick and sand delivery shortages affected masonry pace." : null,
          safetyObservations,
          notes: "Demo site report seeded for dashboard history.",
          submittedById: siteEngineer.id,
        },
      })
    )
  );

  const tinyPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
    "base64"
  );
  const photoRows = [
    ["photos/foundation-pour.png", PhotoCategory.FOUNDATION, "Foundation pour at west grid", "2026-07-06", reports[3].id],
    ["photos/column-rebar.png", PhotoCategory.STRUCTURE, "Column reinforcement inspection", "2026-07-18", reports[5].id],
    ["photos/slab-shuttering.png", PhotoCategory.STRUCTURE, "Ground floor slab shuttering", "2026-07-27", reports[6].id],
    ["photos/mep-sleeves.png", PhotoCategory.ELECTRICAL, "MEP sleeve layout before pour", "2026-08-03", reports[7].id],
    ["photos/brickwork-east.png", PhotoCategory.STRUCTURE, "East elevation brickwork started", "2026-08-07", reports[8].id],
    ["photos/plumbing-lines.png", PhotoCategory.PLUMBING, "Drainage line mockup", "2026-08-08", reports[8].id],
    ["photos/site-safety.png", PhotoCategory.OTHER, "Dust screens and safety barricades", "2026-08-09", reports[9].id],
    ["photos/finishing-samples.png", PhotoCategory.FINISHING, "Tile and paint sample board", "2026-08-10", reports[9].id],
  ] as const;

  for (const [fileKey, category, caption, takenAt, reportId] of photoRows) {
    await writeUpload(fileKey, tinyPng);
    await prisma.photo.create({
      data: {
        projectId: project.id,
        reportId,
        category,
        caption,
        takenAt: date(takenAt),
        fileKey,
        fileUrl: `/api/files/${encodeURIComponent(fileKey)}`,
        mimeType: "image/png",
        uploadedById: siteEngineer.id,
      },
    });
  }

  const documentRows = [
    ["documents/green-valley-contract.txt", "Green Valley Residence Contract", DocumentCategory.CONTRACT, "Contract terms placeholder for demo."],
    ["documents/structural-drawings.txt", "Structural Drawings Set", DocumentCategory.DRAWING, "Drawing register placeholder for demo."],
    ["documents/approved-boq.txt", "Approved BOQ Summary", DocumentCategory.BOQ, "BOQ summary placeholder for demo."],
    ["documents/rmc-invoice.txt", "RMC Invoice July", DocumentCategory.INVOICE, "Invoice placeholder for RMC concrete pours."],
    ["documents/safety-checklist.txt", "Weekly Safety Checklist", DocumentCategory.OTHER, "Safety checklist placeholder for site reports."],
  ] as const;

  for (const [fileKey, name, category, contents] of documentRows) {
    const buffer = Buffer.from(contents, "utf8");
    await writeUpload(fileKey, buffer);
    await prisma.document.create({
      data: {
        projectId: project.id,
        name,
        category,
        fileKey,
        fileUrl: `/api/files/${encodeURIComponent(fileKey)}`,
        mimeType: "text/plain",
        sizeBytes: buffer.length,
        uploadedById: projectManager.id,
      },
    });
  }

  await prisma.activity.createMany({
    data: [
      [contractor.id, "project.created", "Rahul created Green Valley Residence and invited the delivery team.", "2026-06-01T09:30:00.000Z"],
      [projectManager.id, "member.added", "Ananya added Vikram as site engineer for daily execution updates.", "2026-06-01T10:15:00.000Z"],
      [siteEngineer.id, "report.submitted", "Vikram submitted excavation completion update.", "2026-06-15T18:10:00.000Z"],
      [contractor.id, "boq.updated", "Rahul updated RCC and steel BOQ actuals after first vendor bills.", "2026-06-27T11:20:00.000Z"],
      [projectManager.id, "milestone.completed", "Foundation Complete milestone marked completed.", "2026-07-12T16:45:00.000Z"],
      [siteEngineer.id, "photo.uploaded", "Vikram uploaded slab shuttering progress photos.", "2026-07-27T17:35:00.000Z"],
      [homeowner.id, "approval.decided", "Priya approved RMC concrete pour invoice.", "2026-07-16T12:05:00.000Z"],
      [projectManager.id, "approval.rejected", "Ananya rejected imported faucet upgrade due to delivery risk.", "2026-07-30T15:40:00.000Z"],
      [siteEngineer.id, "issue.created", "Vikram reported sand delivery shortfall at material yard.", "2026-08-03T09:10:00.000Z"],
      [contractor.id, "material.delayed", "Rahul flagged sand and brick deliveries as delayed.", "2026-08-04T13:25:00.000Z"],
      [projectManager.id, "issue.created", "Ananya opened critical honeycombing issue for B3 column.", "2026-08-07T10:00:00.000Z"],
      [siteEngineer.id, "report.submitted", "Vikram submitted masonry start and delivery delay report.", "2026-08-07T18:20:00.000Z"],
      [homeowner.id, "approval.requested", "Priya requested kitchen island layout change approval.", "2026-08-08T14:15:00.000Z"],
      [projectManager.id, "expense.submitted", "Ananya submitted sanitary fixture quotation for approval.", "2026-08-08T16:30:00.000Z"],
      [siteEngineer.id, "report.submitted", "Vikram submitted slab pour readiness report.", "2026-08-10T18:00:00.000Z"],
    ].map(([actorId, type, message, createdAt]) => ({
      projectId: project.id,
      actorId: actorId ? String(actorId) : null,
      type: String(type),
      message: String(message),
      meta: { seeded: true },
      createdAt: new Date(String(createdAt)),
    })),
  });

  await prisma.notification.createMany({
    data: [
      [homeowner.id, "approval.pending", "Approval required", "Tiles booking advance needs your decision.", "/approvals"],
      [homeowner.id, "issue.open", "Critical issue opened", "Honeycombing at grid B3 column is open.", "/issues"],
      [homeowner.id, "dashboard.summary", "Weekly progress summary", "Project progress is tracking around mid-stage structure and brickwork.", "/dashboard"],
      [contractor.id, "material.delayed", "Material delivery delayed", "Sand and bricks are delayed for masonry work.", "/procurement"],
      [contractor.id, "issue.assigned", "Issue assigned", "Sump seepage issue is assigned to your team.", "/issues"],
      [contractor.id, "expense.approved", "Expense approved", "RMC concrete pour invoice was approved.", "/expenses"],
      [projectManager.id, "approval.pending", "Change request pending", "Kitchen island layout change is awaiting review.", "/approvals"],
      [projectManager.id, "issue.critical", "Critical quality issue", "B3 column repair method statement is pending.", "/issues"],
      [projectManager.id, "expense.pending", "Expense awaiting approval", "Sanitary fixture quotation is pending.", "/expenses"],
      [siteEngineer.id, "task.overdue", "Task overdue", "MEP slab sleeves need an updated recovery plan.", "/tasks"],
      [siteEngineer.id, "report.reminder", "Daily report reminder", "Submit today's slab pour readiness report.", "/reports"],
      [siteEngineer.id, "photo.uploaded", "Photo uploaded", "Recent progress photos are visible to the team.", "/photos"],
    ].map(([userId, type, title, body, link], index) => ({
      userId: String(userId),
      organizationId: org.id,
      projectId: project.id,
      type: String(type),
      title: String(title),
      body: String(body),
      link: String(link),
      readAt: index % 4 === 0 ? date("2026-08-10") : null,
    })),
  });

  const [boqCount, taskCount, materialRequestCount, expenseAggregate] = await Promise.all([
    prisma.boqItem.count({ where: { projectId: project.id } }),
    prisma.task.count({ where: { projectId: project.id } }),
    prisma.materialRequest.count({ where: { projectId: project.id } }),
    prisma.expense.aggregate({
      where: { projectId: project.id, status: ExpenseStatus.APPROVED },
      _sum: { amount: true },
    }),
  ]);

  console.log("Seed complete:");
  console.log(`- Organization: ${org.name} (${org.slug})`);
  console.log(`- Project: ${project.name}`);
  console.log(`- Demo users: ${DEMO_EMAILS.join(", ")}`);
  console.log(`- BOQ items: ${boqCount}`);
  console.log(`- Tasks: ${taskCount}`);
  console.log(`- Material requests: ${materialRequestCount}`);
  console.log(`- Approved expenses total: INR ${expenseAggregate._sum.amount?.toString() ?? "0"}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
