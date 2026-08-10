# BuildTrack — Architecture

## 1. Overview

BuildTrack is a full-stack Next.js application with PostgreSQL, Prisma ORM, session authentication, and a modular domain API. The MVP favors simplicity and demonstrability over microservices.

```
┌─────────────────────────────────────────────────────────┐
│  Browser (Desktop / Tablet / Mobile)                    │
│  Next.js App Router + React + Tailwind + shadcn/ui      │
└───────────────────────────┬─────────────────────────────┘
                            │ HTTPS
┌───────────────────────────▼─────────────────────────────┐
│  Next.js Server                                         │
│  ├─ App Router pages (SSR/CSR hybrid)                   │
│  ├─ Route Handlers (REST API under /api)                │
│  ├─ Auth (credentials + sessions)                       │
│  ├─ RBAC + tenant guards                                │
│  └─ Domain services (calculations, health, activity)    │
└───────────────┬──────────────────────────┬──────────────┘
                │                          │
        ┌───────▼────────┐        ┌────────▼────────┐
        │  PostgreSQL    │        │  File Storage   │
        │  (Prisma ORM)  │        │  (Local / S3*)  │
        └────────────────┘        └─────────────────┘
```

\* Local filesystem in development; provider interface ready for S3, R2, Supabase Storage.

---

## 2. Tech Stack

| Layer | Choice |
|-------|--------|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| UI | Tailwind CSS, shadcn/ui, Lucide icons, Recharts |
| Auth | Auth.js (NextAuth v5) — Credentials + JWT/session |
| ORM | Prisma |
| DB | PostgreSQL 16 |
| Validation | Zod |
| Testing | Vitest (unit/integration), Playwright (E2E) |
| Package manager | npm |

---

## 3. Application Structure

```
/
├── docs/                     # Product & technical docs
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/
├── public/
├── src/
│   ├── app/
│   │   ├── (auth)/           # login, signup, forgot-password
│   │   ├── (app)/            # authenticated shell + modules
│   │   ├── api/              # REST route handlers
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/               # shadcn primitives
│   │   ├── layout/           # sidebar, header, mobile nav
│   │   └── domain/           # feature components
│   ├── lib/
│   │   ├── auth.ts
│   │   ├── db.ts
│   │   ├── rbac.ts
│   │   ├── storage/          # StorageProvider abstraction
│   │   ├── calculations/     # budget, progress, health
│   │   └── validators/
│   ├── services/             # business logic per domain
│   └── types/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── .env.example
└── package.json
```

---

## 4. API Design

REST under `/api/v1/...` (or `/api/...` for MVP brevity).

Conventions:
- JSON request/response
- Zod validation on input
- `401` unauthenticated, `403` unauthorized, `404` missing, `422` validation
- Pagination: `?page=&pageSize=` (default 20)
- Filtering/search via query params
- All project-scoped routes verify membership + tenant

Core route groups:
- `/api/auth/*` — Auth.js handlers
- `/api/organizations`
- `/api/projects`
- `/api/projects/:id/dashboard`
- `/api/projects/:id/tasks`
- `/api/projects/:id/milestones`
- `/api/projects/:id/boq`
- `/api/projects/:id/materials`
- `/api/projects/:id/reports`
- `/api/projects/:id/photos`
- `/api/projects/:id/issues`
- `/api/projects/:id/approvals`
- `/api/projects/:id/expenses`
- `/api/projects/:id/documents`
- `/api/notifications`
- `/api/profile`

---

## 5. Authentication & Authorization

1. **Auth:** email/password via Auth.js Credentials provider; bcrypt password hashes; sessions stored/signed per Auth.js config.
2. **Forgot password:** token stored hashed with expiry; reset link flow (email delivery stubbed/logged in MVP — UI + API complete; no real SMTP required for demo).
3. **RBAC:** permission checks in `lib/rbac.ts` keyed by organization/project role.
4. **Tenant isolation:** every query filters by `organizationId` derived from membership; never trust client-supplied org IDs alone.
5. **Audit:** critical actions (approvals, expense status, deletes) write to `activities` and optionally audit fields.

---

## 6. File Storage Abstraction

```ts
interface StorageProvider {
  upload(key: string, data: Buffer, contentType: string): Promise<{ key: string; url: string }>;
  delete(key: string): Promise<void>;
  getUrl(key: string): Promise<string>;
}
```

Implementations:
- `LocalStorageProvider` — writes under `storage/uploads/`
- `S3StorageProvider` — stub/ready interface for AWS S3 / R2 / Supabase

Env: `STORAGE_PROVIDER=local|s3`, plus S3 credentials when applicable.

Security: MIME allowlist, size limits, random keys, authz on download.

---

## 7. Domain Services

| Service | Responsibility |
|---------|----------------|
| `ProjectService` | CRUD, members, status |
| `BoqService` | items, totals, CSV |
| `TaskService` | CRUD, kanban updates, dependencies, progress |
| `MilestoneService` | CRUD + dashboard slice |
| `ProcurementService` | material requests, delay detection |
| `ExpenseService` | expenses + approval linkage |
| `ApprovalService` | unified approval workflow |
| `IssueService` | defects lifecycle |
| `ReportService` | daily site reports |
| `PhotoService` | uploads + gallery |
| `DocumentService` | document repository |
| `NotificationService` | in-app notifications |
| `ActivityService` | timeline events |
| `DashboardService` | aggregates + health score |

Side effects (notifications + activities) are triggered from services after successful mutations.

---

## 8. UI Architecture

- Authenticated shell: collapsible sidebar (desktop), bottom/drawer nav (mobile)
- Module pages under `/projects/[projectId]/...`
- Shared components: `DataTable`, `StatusBadge`, `ProgressBar`, `EmptyState`, `ConfirmDialog`, form modals
- Charts via Recharts fed from API dashboard payloads only
- Currency display: INR (₹) with Indian grouping

Navigation:
Dashboard · Projects · Tasks · BOQ & Budget · Procurement · Site Reports · Photos · Issues · Approvals · Expenses · Documents · Settings

---

## 9. Security

- Env-based secrets (`DATABASE_URL`, `AUTH_SECRET`, storage keys)
- Rate limiting on auth endpoints (in-memory MVP limiter)
- CSRF protection via Auth.js / SameSite cookies
- Soft deletes where recovery matters (`deletedAt`)
- No secrets in client bundles

---

## 10. Testing Strategy

- **Unit:** calculation helpers (BOQ, budget remaining, delay rules, health score)
- **Integration:** API + Prisma against test DB
- **E2E:** Homeowner approve flow; Contractor task/expense; Site engineer report/photo/issue

---

## 11. Dependencies & Risks

| Risk | Mitigation |
|------|------------|
| Greenfield empty repo | Scaffold Next.js + Prisma from scratch with clear phases |
| No managed Postgres in env | Install/run local PostgreSQL via apt or Docker; document in README |
| Scope creep | Strict MVP module list; non-goals documented |
| File upload complexity | Abstract storage; local provider first |
| Auth email delivery | Implement token reset UI/API; log reset links in dev |
| Demo realism | Seed script with Green Valley Residence dataset |
| Mobile UX | Mobile-first forms for reports/photos/issues |
| Calculation drift | Centralize formulas in `lib/calculations`; unit test |

---

## 12. Environment Variables

```
DATABASE_URL=
AUTH_SECRET=
AUTH_URL=
STORAGE_PROVIDER=local
STORAGE_LOCAL_PATH=./storage/uploads
# Optional S3
S3_BUCKET=
S3_REGION=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_ENDPOINT=
```
