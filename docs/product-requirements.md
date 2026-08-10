# BuildTrack — Product Requirements Document (MVP)

## 1. Product Summary

**Product:** BuildTrack  
**Tagline:** One place to manage your construction project.  
**Type:** Construction project coordination SaaS (MVP)  
**Goal:** Bring planning, progress, budget, procurement, issues and approvals into one simple workspace for homeowners, contractors, project managers and site engineers.

This is **not** an ERP. Scope is intentionally limited to validate commercial demand with real users.

---

## 2. Problem Statement

Construction projects fail coordination across:

- Budget / BOQ vs actual spend
- Task and milestone progress
- Material requests and deliveries
- Site updates and photos
- Defects / issues
- Approvals (materials, expenses, changes)

Stakeholders currently rely on WhatsApp, spreadsheets and verbal updates. BuildTrack replaces that with one project workspace and a health dashboard.

---

## 3. Target Users (MVP)

| Role | Primary jobs |
|------|----------------|
| **Homeowner** | Monitor progress/budget; approve/reject requests |
| **Contractor** | Own project delivery; manage tasks, BOQ, procurement, expenses, photos, issues |
| **Project Manager** | Manage budget, BOQ, tasks, procurement, issues, approvals; view reports |
| **Site Engineer** | Daily progress, tasks, photos, site issues, daily reports |

**Out of MVP:** architects, suppliers, labour-worker dedicated apps.

---

## 4. Core Workflow

```
Project → Budget/BOQ → Tasks & Milestones → Procurement → Site Updates
→ Photos → Issues/Defects → Approvals → Expenses → Dashboard
```

---

## 5. Functional Requirements

### 5.1 Authentication & Profile
- Sign up, login, logout, forgot password, user profile
- Password hashing; session-based auth
- Organization membership with roles

### 5.2 Organizations & Tenancy
- User creates/joins an organization
- All project data scoped to organization (tenant isolation)
- Project members with project-level roles

### 5.3 Projects
Fields: name, type, location, description, start date, expected completion, budget, owner, contractor, PM, status (`Planning` | `In Progress` | `On Hold` | `Completed`)

### 5.4 Dashboard (highest priority screen)
Computed (never hard-coded):
- Overall progress %
- Budget: total, actual spend, committed, remaining, variance
- Schedule: planned vs projected completion, days ahead/behind, delayed tasks
- Procurement: pending requests/deliveries, delayed materials
- Issues: open, critical, overdue
- Approvals: pending / approved / rejected
- Milestones upcoming
- Recent photos
- Recent activity
- Project health (🟢 Healthy / 🟡 At Risk / 🔴 Critical) with reasons

### 5.5 BOQ / Budget
CRUD + search/filter + CSV export.  
Categories: Civil, Electrical, Plumbing, Flooring, Painting, Woodwork, Kitchen, Sanitary, Labour, Miscellaneous.  
`Estimated Amount = Quantity × Estimated Rate`  
`Variance = Actual Amount − Estimated Amount`

### 5.6 Tasks
List / Kanban / Calendar. Dependencies, priority, completion %.  
Project completion = average of task completion percentages (equal weight unless phase weight is later added).

### 5.7 Milestones
Standard construction milestones with target/actual dates and completion %.

### 5.8 Procurement
Workflow: Request → Approval → Purchase → Delivery.  
Delayed when `today > requiredDate AND status ≠ Delivered`.

### 5.9 Daily Site Reports
Chronological reports with work, workers, materials, problems, safety, notes, photos.

### 5.10 Photos
Gallery with category/date filters; recent photos on dashboard.

### 5.11 Issues / Defects
Severity + status workflow; overdue when past due and not closed.

### 5.12 Approvals
For material requests, expenses, change requests. Homeowner (and authorized roles) can approve/reject with comment.

### 5.13 Expenses
Categories and approval statuses. Dashboard uses **approved** expenses for spend.

### 5.14 Documents
Contracts, drawings, BOQ, invoices, receipts, approvals, other — upload/download/delete per permissions.

### 5.15 Notifications (in-app only)
Task assigned/overdue, material delayed, approval requested/completed, issue assigned, expense submitted/approved/rejected. Architecture must be extensible for email/SMS later.

### 5.16 Activity Timeline
Persisted feed of meaningful project events.

### 5.17 Search & Filter
Per-module search/filter for tasks, BOQ, procurement, expenses, issues, documents. No global search in MVP.

---

## 6. Role-Based Access (RBAC)

| Capability | Homeowner | Contractor | PM | Site Engineer |
|------------|:---------:|:----------:|:--:|:-------------:|
| View project / dashboard | ✓ | ✓ | ✓ | ✓ |
| Create / manage project | | ✓ | ✓ | |
| Manage BOQ / budget | view | ✓ | ✓ | |
| Manage tasks | view | ✓ | ✓ | update |
| Procurement | view | ✓ | ✓ | |
| Site reports | view | ✓ | ✓ | create |
| Photos | view | ✓ | ✓ | upload |
| Issues | view | ✓ | ✓ | create |
| Approvals | approve | request | manage | |
| Expenses | view | submit | manage | |
| Documents | view | ✓ | ✓ | limited |

Exact permission matrix is enforced in API middleware and UI.

---

## 7. Business Rules (Calculations)

| Rule | Formula |
|------|---------|
| Remaining budget | `Project.budget − SUM(approved expenses)` |
| Committed | Sum of approved material requests not yet fully delivered (qty × rate estimate when available) |
| BOQ estimated | `quantity × estimatedRate` |
| BOQ variance | `actualAmount − estimatedAmount` |
| Project completion | `AVG(task.completionPercent)` across non-deleted tasks |
| Delayed task | `today > dueDate AND status ≠ Completed` |
| Delayed material | `today > requiredDate AND status ≠ Delivered AND status ≠ Cancelled` |
| Overdue issue | `today > dueDate AND status ≠ Closed AND status ≠ Resolved` |
| Schedule variance (days) | `projectedCompletion − plannedCompletion` (projected from incomplete tasks / progress rate) |

### Project Health Scoring

Start at **100**. Deduct:

| Signal | Penalty |
|--------|---------|
| Each delayed task | −5 (cap −25) |
| Budget overspend > 5% of budget | −15; > 15% → −25 |
| Each delayed material | −5 (cap −20) |
| Each critical open issue | −10 |
| Each overdue issue | −5 (cap −15) |

| Score | Status |
|------:|--------|
| ≥ 80 | Healthy |
| 50–79 | At Risk |
| < 50 | Critical |

Reasons list the top contributing signals for the UI explanation.

---

## 8. Non-Functional Requirements

- Responsive: desktop, tablet, mobile (prioritize site reports, photos, tasks, issues on mobile)
- Strict TypeScript
- PostgreSQL persistence for all important actions
- Secure auth, RBAC, tenant isolation, validated uploads
- File storage abstraction (local + S3/R2/Supabase-ready)
- Loading / empty / error / success states on major screens
- No fake buttons, charts, or hard-coded dashboard numbers

---

## 9. Demo Dataset

**Org:** GreenBuild Constructions  
**Project:** Green Valley Residence — Hyderabad, Telangana — Budget ₹45,00,000  

Include: 30+ BOQ items, 20+ tasks, 8 milestones, 10+ material requests, 10 expenses, 8 issues, 5+ approvals, 10 site reports, sample photos, activity history, and demo users for all four roles.

---

## 10. MVP Non-Goals

AI assistant, AI risk prediction, WhatsApp/SMS/email, payments, accounting, supplier marketplace, advanced Gantt, advanced analytics, payroll, inventory ERP, complex billing, architect/labour modules, multi-language.

---

## 11. Definition of Done

A user can register → create org → create project → add members → manage BOQ, budget, tasks, milestones, procurement, site reports, photos, issues, expenses, approvals, documents → receive notifications → view activity → view calculated dashboard & health — on mobile and desktop — with data persisted in PostgreSQL.
