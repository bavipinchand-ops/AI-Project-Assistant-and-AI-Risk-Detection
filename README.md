# BuildTrack

BuildTrack is a construction project tracking app built with Next.js 15 App Router, Tailwind CSS v4, shadcn/ui, NextAuth, Prisma, and Postgres.

## Environment

Create `.env`:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/buildtrack"
AUTH_SECRET="replace-with-a-long-random-secret"
AUTH_URL="http://localhost:3000"
STORAGE_DRIVER="local"
STORAGE_LOCAL_PATH="./storage/uploads"
```

## Postgres

Start a local Postgres instance and create the database:

```bash
createdb buildtrack
```

If you use Docker:

```bash
docker run --name buildtrack-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=buildtrack -p 5432:5432 -d postgres:16
```

## Install, migrate, and seed

```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```

The seed creates a demo organization, project, BOQ, tasks, procurement requests, expenses, approvals, reports, photos, documents, activity, and notifications.

## Demo users

All seeded users use password:

```text
Demo@1234
```

Accounts:

- homeowner@greenbuild.demo
- contractor@greenbuild.demo
- pm@greenbuild.demo
- engineer@greenbuild.demo

## Development

```bash
npm run dev
```

Open http://localhost:3000 and login with a demo user. The authenticated app starts at `/dashboard`; public auth pages are under `/login`, `/signup`, `/forgot-password`, and `/reset-password`.
