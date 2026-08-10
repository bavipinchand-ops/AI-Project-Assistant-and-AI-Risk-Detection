import { expect, test, type Page } from "@playwright/test";

test.setTimeout(90_000);

async function login(page: Page, email: string, password = "Demo@1234") {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /^login$/i }).click();
  await page.waitForURL(/\/(dashboard|projects)/, { timeout: 30_000 });
}

test.describe("Homeowner journey", () => {
  test("login → dashboard → approve request", async ({ page }) => {
    await login(page, "homeowner@greenbuild.demo");
    await expect(page.getByText(/overall progress/i)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("heading", { name: /green valley residence/i })).toBeVisible();

    await page.goto("/approvals");
    await expect(page.getByText(/approvals/i).first()).toBeVisible();

    const approveButton = page.getByRole("button", { name: /^approve$/i }).first();
    if (await approveButton.isVisible().catch(() => false)) {
      await approveButton.click();
      const comment = page.locator("textarea[name='comment'], textarea").first();
      if (await comment.isVisible().catch(() => false)) {
        await comment.fill("Approved for demo E2E");
      }
      await page.getByRole("button", { name: /submit decision/i }).click();
      await expect(page.getByText(/approved|updated|decision/i).first()).toBeVisible({
        timeout: 15_000,
      });
    }
  });
});

test.describe("Contractor journey", () => {
  test("login → create task → submit expense", async ({ page }) => {
    await login(page, "contractor@greenbuild.demo");

    await page.goto("/tasks");
    await page.getByRole("button", { name: /new task/i }).click();
    const taskName = `E2E Task ${Date.now()}`;
    await page.locator('input[name="name"], #create-name').first().fill(taskName);
    const due = page.locator('input[name="dueDate"], #create-dueDate').first();
    if (await due.count()) await due.fill("2026-09-15");
    await page.getByRole("button", { name: /create task/i }).click();
    await expect(page.getByText(taskName).first()).toBeVisible({ timeout: 15_000 });

    await page.goto("/expenses");
    await page.getByRole("button", { name: /submit expense/i }).first().click();
    const expenseTitle = `E2E Expense ${Date.now()}`;
    await page.locator('input[name="title"]').fill(expenseTitle);
    await page.locator('input[name="amount"]').fill("15000");
    await page.locator('input[name="expenseDate"]').fill("2026-08-10");
    await page.locator('form').filter({ has: page.locator('input[name="title"]') }).getByRole("button", { name: /submit expense/i }).click();
    await expect(page.getByText(expenseTitle).first()).toBeVisible({ timeout: 15_000 });
  });
});

test.describe("Site engineer journey", () => {
  test("login → submit report → create issue", async ({ page }) => {
    await login(page, "engineer@greenbuild.demo");

    await page.goto("/reports");
    await page.getByRole("button", { name: /new report/i }).click();
    await page.locator('textarea[name="workCompleted"]').fill("E2E poured slab section B");
    await page.locator('input[name="workersPresent"]').fill("12");
    await page.getByRole("button", { name: /submit report/i }).click();
    await expect(page.getByText(/poured slab section b/i).first()).toBeVisible({
      timeout: 15_000,
    });

    await page.goto("/issues");
    await page.getByRole("button", { name: /new issue/i }).click();
    const issueTitle = `E2E Issue ${Date.now()}`;
    await page.locator('input[name="title"]').fill(issueTitle);
    await page.locator('textarea[name="description"]').fill("Crack noticed near staircase during E2E");
    await page.getByRole("button", { name: /save issue/i }).click();
    await expect(page.getByText(issueTitle).first()).toBeVisible({ timeout: 15_000 });
  });
});
