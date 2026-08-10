import { describe, expect, it } from "vitest";
import { ProjectRole } from "@/generated/prisma/client";
import { can, canApprove, permissionsFor } from "@/lib/rbac";

describe("project RBAC", () => {
  it("allows homeowners to decide approvals but not manage execution", () => {
    expect(canApprove(ProjectRole.HOMEOWNER)).toBe(true);
    expect(can(ProjectRole.HOMEOWNER, "approval:decide")).toBe(true);
    expect(can(ProjectRole.HOMEOWNER, "task:manage")).toBe(false);
    expect(can(ProjectRole.HOMEOWNER, "boq:manage")).toBe(false);
  });

  it("prevents site engineers from managing BOQ or approvals", () => {
    expect(can(ProjectRole.SITE_ENGINEER, "boq:view")).toBe(true);
    expect(can(ProjectRole.SITE_ENGINEER, "boq:manage")).toBe(false);
    expect(can(ProjectRole.SITE_ENGINEER, "approval:decide")).toBe(false);
    expect(canApprove(ProjectRole.SITE_ENGINEER)).toBe(false);
  });

  it("allows contractors to create and update tasks", () => {
    expect(can(ProjectRole.CONTRACTOR, "task:view")).toBe(true);
    expect(can(ProjectRole.CONTRACTOR, "task:manage")).toBe(true);
    expect(can(ProjectRole.CONTRACTOR, "task:update")).toBe(true);
    expect(can(ProjectRole.CONTRACTOR, "approval:decide")).toBe(false);
  });

  it("allows project managers to manage budget-sensitive workflows", () => {
    expect(can(ProjectRole.PROJECT_MANAGER, "boq:manage")).toBe(true);
    expect(can(ProjectRole.PROJECT_MANAGER, "procurement:manage")).toBe(true);
    expect(can(ProjectRole.PROJECT_MANAGER, "expense:manage")).toBe(true);
    expect(can(ProjectRole.PROJECT_MANAGER, "approval:decide")).toBe(true);
  });

  it("denies permissions without a project role", () => {
    expect(can(null, "dashboard:view")).toBe(false);
    expect(can(undefined, "project:view")).toBe(false);
    expect(canApprove(null)).toBe(false);
  });

  it("returns a defensive copy of role permissions", () => {
    const first = permissionsFor(ProjectRole.CONTRACTOR);
    first.pop();

    expect(permissionsFor(ProjectRole.CONTRACTOR)).toContain("members:manage");
  });
});
