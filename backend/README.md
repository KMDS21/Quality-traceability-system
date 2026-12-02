# DTQS API — application and data tiers

Express API for the Die Traceability & Quality Tracking System. This folder is
the middle tier: HTTP routes and controllers, business services with their
queries, Sequelize models and PostgreSQL migrations.

## Three-tier layout

| Tier | Where | Responsibility |
|---|---|---|
| Presentation | `../frontend` (separate branch) | React screens, forms, routing |
| Application | `src/routes`, `src/controllers`, `src/services` | HTTP handling, business rules, transactions, queries |
| Data | `src/models`, `src/migrations`, PostgreSQL | Persistence and constraints |

Controllers never query Sequelize directly. Services own the rules, the
transaction boundaries and the queries; models only describe the tables.

## Scripts

```bash
npm install
npm run dev          # nodemon on PORT (default 4000)
npm start            # production start
npm test             # Jest unit tests (no database required)
npm run db:migrate   # apply migrations
npm run db:seed      # seed users, stages and fail reasons
npm run db:setup     # migrate + seed
npm run db:reset     # roll back, migrate and seed again
```

## Configuration

Copy `.env.example` to `.env` and fill it in. `DATABASE_URL` points at Neon;
discrete `DB_*` values are the fallback for a local Postgres.

```
DATABASE_URL=postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require
JWT_SECRET=...
CLIENT_URL=http://localhost:5173
```

## Seeded accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@dtqs.com | admin@123 |
| Manager | manager@dtqs.com | manager@123 |

The seeder creates only these accounts, the five process stages and the five
fail reasons, so a fresh database can accept jobs straight away. Suppliers,
plants, die types, batches, imported dies and jobs start empty and are added
through the admin screens. Change the passwords after the first sign-in.

## API

All routes are under `/api`. Every route except `POST /auth/login` and
`GET /health` requires `Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `GET /auth/me`, `PATCH /auth/password` |
| Users | `GET/POST /users`, `PATCH /users/:id` |
| Suppliers | `GET/POST /suppliers`, `PATCH /suppliers/:id`, `GET /suppliers/:id/batches` |
| Plants | `GET/POST /plants`, `PATCH /plants/:id` |
| Batches | `GET/POST /batches`, `GET/PATCH /batches/:id`, `GET /batches/:id/jobs` |
| Die types | `GET/POST /die-types`, `PATCH /die-types/:id` |
| Stages | `GET/POST /stages`, `PATCH /stages/reorder`, `PATCH /stages/:id` |
| Fail reasons | `GET/POST /fail-reasons`, `PATCH /fail-reasons/:id` |
| Jobs | `GET /jobs`, `GET /jobs/options`, `GET /jobs/:id`, `POST /jobs`, `PATCH /jobs/:id`, `POST /jobs/:id/stages/current` |
| Trace | `GET /trace/job/:jobNo`, `GET /trace/batch/:batchNo`, `GET /trace/supplier/:id` |
| Reports | `GET /reports/supplier-failure`, `/batch-failure`, `/stage-failure`, `/reasons`, `/dashboard` |
| Imported dies | `GET/POST /imported-dies`, `PATCH /imported-dies/:id` |
| Audit | `GET /audit-logs` |

## Rules enforced in the service layer

- A job starts In Progress at the first active stage.
- A job must reference an active batch, die type and plant.
- Pass advances the stage; pass on the last stage completes the job.
- Fail requires an active reason and ends the job as Failed.
- A saved stage log is never edited; corrections are new attempts.
- Stage order cannot change while jobs are In Progress.
- A batch's supplier and number are frozen once a job uses it.
- Imported dies live in their own table with no production foreign keys.
