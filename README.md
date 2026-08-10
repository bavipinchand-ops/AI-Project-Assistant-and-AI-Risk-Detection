# BuildTrack

**One place to manage your construction project.**

Construction project coordination MVP for homeowners, contractors, project managers, and site engineers. Built with Next.js 15, TypeScript, Tailwind CSS, shadcn/ui, Auth.js, Prisma, and PostgreSQL.

## Features

Projects · Dashboard (calculated health) · BOQ & Budget · Tasks (list/kanban/calendar) · Milestones · Procurement · Site reports · Photos · Issues · Approvals · Expenses · Documents · Notifications · Activity feed · RBAC

## Environment

Copy `.env.example` to `.env`:

```bash
DATABASE_URL="postgresql://buildtrack:buildtrack@localhost:5432/buildtrack?schema=public"
AUTH_SECRET="replace-with-a-long-random-secret"
AUTH_URL="http://localhost:3000"
STORAGE_PROVIDER="local"
STORAGE_LOCAL_PATH="./storage/uploads"
```

## Postgres

```bash
sudo service postgresql start
sudo -u postgres createuser -s buildtrack || true
sudo -u postgres psql -c "ALTER USER buildtrack WITH PASSWORD 'buildtrack';"
sudo -u postgres createdb -O buildtrack buildtrack || true
```

Or Docker:

```bash
docker run --name buildtrack-postgres -e POSTGRES_USER=buildtrack -e POSTGRES_PASSWORD=buildtrack -e POSTGRES_DB=buildtrack -p 5432:5432 -d postgres:16
```

## Install, migrate, and seed

```bash
npm install
npm run db:migrate
npm run db:seed
```

## Demo users

Password for all: `Demo@1234`

| Role | Email |
|------|-------|
| Homeowner | homeowner@greenbuild.demo |
| Contractor | contractor@greenbuild.demo |
| Project Manager | pm@greenbuild.demo |
| Site Engineer | engineer@greenbuild.demo |

Demo project: **Green Valley Residence** (Hyderabad) — GreenBuild Constructions — budget ₹45,00,000.

## Development

```bash
npm run dev
```

Open http://localhost:3000

## Tests

```bash
npm test          # unit + integration (Vitest)
npm run build && npm run test:e2e
```

## Docs

- `docs/product-requirements.md`
- `docs/architecture.md`
- `docs/database-schema.md`
- `docs/mvp-roadmap.md`

### Project completion

Average of task `completionPercent` values (equal weight).

### Project health

Starts at 100; penalties for delayed tasks, budget overspend, delayed materials, critical/overdue issues. ≥80 Healthy · 50–79 At Risk · <50 Critical.
