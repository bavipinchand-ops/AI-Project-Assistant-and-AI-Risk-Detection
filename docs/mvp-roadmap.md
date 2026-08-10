# BuildTrack — MVP Roadmap

## Current State

- Repository is greenfield (README only).
- Target stack: Next.js + TypeScript + Tailwind + shadcn/ui + Prisma + PostgreSQL.
- No existing application code to preserve.

## Implementation Plan

Build **module by module**. Each phase ends with persistence verified and basic tests before advancing.

---

### Phase 1 — Foundation
**Goal:** Runnable app skeleton with auth and RBAC.

- Scaffold Next.js + TypeScript + Tailwind + shadcn/ui
- PostgreSQL + Prisma schema (all MVP tables)
- Auth: signup, login, logout, forgot/reset password, profile
- Organizations + membership
- RBAC helpers and route guards
- App shell: sidebar, mobile nav, settings stub
- Storage abstraction (local provider)
- `.env.example`, README setup

**Exit criteria:** User can register, create org, log in/out, view empty projects list.

---

### Phase 2 — Projects & Dashboard Shell
- Project CRUD + members + statuses
- Project switcher / project detail
- Dashboard layout with loading/empty states wired to API stubs/aggregates

**Exit criteria:** Create **Green Valley Residence**-shaped project; open dashboard shell.

---

### Phase 3 — BOQ, Tasks, Milestones
- BOQ CRUD, calculations, search/filter, CSV export, summary totals
- Tasks: list, kanban, calendar; dependencies; completion %
- Milestones CRUD
- Project completion from tasks

**Exit criteria:** BOQ math correct; task updates change project progress.

---

### Phase 4 — Procurement & Expenses
- Materials catalog + material requests workflow
- Delay detection
- Expenses with statuses; receipt upload
- Approval records created for requests needing approval

**Exit criteria:** Delayed materials appear from date/status rules; expenses persist.

---

### Phase 5 — Site Ops
- Daily site reports (mobile-friendly)
- Photo upload + gallery + filters
- Issues/defects lifecycle + photo attach

**Exit criteria:** Site engineer can submit report, photo, issue from UI.

---

### Phase 6 — Approvals, Documents, Notifications, Activity
- Unified approvals queue (approve/reject + comment)
- Documents repository
- In-app notifications for key events
- Activity timeline writes on mutations

**Exit criteria:** Homeowner can approve a pending request; notification + activity appear.

---

### Phase 7 — Dashboard Intelligence
- DashboardService aggregates (budget, schedule, procurement, issues, approvals)
- Project health score + reasons
- Charts/progress from live data
- Recent photos + activity on dashboard

**Exit criteria:** No hard-coded dashboard KPIs; health matches seeded data.

---

### Phase 8 — Demo, Tests, Polish
- Seed script (GreenBuild + full demo volume)
- Unit tests for calculations + RBAC
- API/integration tests for core flows
- Playwright E2E: Homeowner, Contractor, Site Engineer journeys
- Security pass (authz, uploads, env)
- UX polish + responsive fixes
- Performance basics (indexes already in schema; avoid N+1 on dashboard)

**Exit criteria:** Definition of Done checklist satisfied.

---

## Suggested Demo Users (seed)

| Role | Email | Password |
|------|-------|----------|
| Homeowner | homeowner@greenbuild.demo | Demo@1234 |
| Contractor | contractor@greenbuild.demo | Demo@1234 |
| Project Manager | pm@greenbuild.demo | Demo@1234 |
| Site Engineer | engineer@greenbuild.demo | Demo@1234 |

---

## Dependencies

- Node.js 22+
- PostgreSQL 16
- npm

## Risks (summary)

1. **Environment has no Postgres/Docker preinstalled** — install during Phase 1.
2. **Large surface area** — stick to MVP modules; reuse components aggressively.
3. **Auth email** — reset flow works with logged token/link in development.
4. **File storage** — local first; S3 interface unused until configured.
5. **Time-box polish** — prioritize correct calculations and demo path over secondary UI flourishes.

---

## Success Metric for This MVP

A stakeholder can log in as each role, walk the core workflow on the Green Valley Residence project, and see a **calculated** dashboard that reflects real database state.
