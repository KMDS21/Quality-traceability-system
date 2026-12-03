# Testing

All commands run from `backend/`.

## Isolation

The suite never touches development data. `tests/helpers/env.js` points the
process at a separate database:

- `TEST_DATABASE_URL` — use this database exactly as given.
- otherwise the `_test` database is derived from `DATABASE_URL`
  (`neondb` → `neondb_test`, or `TEST_DB_NAME`). It is created on demand.

Global setup runs `sequelize.sync({ force: true })` on that database once per
run. Each integration file truncates and re-seeds the standard fixtures before
every test. Never point `TEST_DATABASE_URL` at a production database.

`src/config/database.js` and `database.cli.js` pin every connection to
`SET search_path TO public`. Neon's pooled endpoint can hand back a backend
connection that inherited a stray `search_path`, and without this the API
would silently query the wrong schema.

## Commands

| Command | What it runs |
| --- | --- |
| `npm test` | Unit + integration |
| `npm run test:unit` | Pure logic only (no database) |
| `npm run test:integration` | Supertest against a real Express app and test DB |
| `npm run test:coverage` | Everything with a coverage report |

## What is covered

- **Unit** — job rules (stage order, next stage, failure rate, pass/fail
  guards), pagination cap, query parsers, `ApiError`, Zod validation middleware,
  JWT/role middleware.
- **Integration** — every router mounted in `src/routes/index.js`:
  - auth (login, me, password change, bad credentials, deactivated account)
  - users, suppliers, plants, die types, plate types, workstations, fail reasons
  - stages (reorder, template and current-stage delete guards)
  - raw materials (unique supplier + material, identity lock, cascade delete)
  - process templates (complexity rules, upsert, stage validation)
  - references and sections (auto `REF-S-Dn` numbering, add dies, rack audit,
    cascade delete, section report payload)
  - jobs (filters, pagination, stage pass/fail, finish-time bounds, final
    hardness, job-number permissions, audit trail)
  - imported dies (date-range filter), reports (all five endpoints), audit logs,
    trace endpoints
  - role guards (401, 403), validation envelope (422), conflicts (409), 404s,
    and no password hashes in any response.

## Load tests

Start the API against a non-production database, then:

```powershell
$env:API_URL = "http://localhost:4000"
npm run test:load
```

Optional: `LOAD_DURATION` (seconds, default 20), `LOAD_CONCURRENCY` (default
20), `LOAD_EMAIL`, `LOAD_PASSWORD`.

Thresholds enforced by exit code: read p95 < 300 ms, section/report p95 <
800 ms, error rate < 0.5 %. The report prints p50/p95/p99 per scenario.

To generate data through the API (never directly in the database):

```powershell
$env:LOAD_SEED_CONFIRM = "yes"
$env:LOAD_SECTIONS = "100"
$env:LOAD_DIES = "5"
npm run test:load:seed
```

It refuses to run without `LOAD_SEED_CONFIRM=yes` and writes references prefixed
`LOAD-…` so they are easy to find and delete.

## Query optimisation

Migration `010-perf-indexes` adds:

- `jobs(status, created_at)`, `jobs(plant_id)`, `jobs(die_type_id)`
- `job_stage_logs(completed_at)`, `job_stage_logs(fail_reason_id)`
- `audit_logs(entity, entity_id)`, `imported_dies(receive_date)`
- `pg_trgm` GIN indexes for the `ILIKE '%term%'` columns (job number, section
  number, rack, reference number, imported die ref/rack, supplier name, material
  type).

`sectionService.report` used to run two queries per die (`findById` with logs).
It now loads every die of the section in one query via
`jobService.listBySectionIds`, so the report is a constant three queries
(section, dies + stages, logs) regardless of die count.

Re-run the same load scenario before and after a query change and compare the
p95 table rather than relying on a single sample.
