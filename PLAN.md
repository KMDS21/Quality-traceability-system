# Project Plan: Die Traceability & Quality Tracking System (DTQS)

**Goal:** Build a web app that traces every failed die back to the supplier raw material batch it came from.
**Hosting:** Vercel (frontend) + Render (backend and PostgreSQL). No AWS.
**Companion document:** `SRS.md`

---

## 1. Tech stack

| Layer | Choice |
|---|---|
| Frontend (presentation tier) | React 19 + TypeScript (Vite), React Router, Tailwind CSS v4, shadcn/ui, Recharts, Axios |
| Backend (application tier) | Node.js, Express, Zod validation, JWT, bcryptjs, Sequelize migrations |
| Database (data tier) | PostgreSQL on Neon |
| File storage (optional) | Cloudinary or Supabase Storage |
| Testing | Jest and Supertest (API), React Testing Library (key screens) |
| CI | GitHub Actions (lint and test only) |
| Deploy | Vercel and Render auto-deploy from GitHub |

---

## 2. Repository structure

```
dtqs/
├── backend/                     # APPLICATION TIER
│   ├── src/
│   │   ├── routes/              # HTTP endpoints, mounted in routes/index.js
│   │   ├── controllers/         # request/response translation only
│   │   ├── services/            # business rules, transactions and queries
│   │   ├── models/              # Sequelize models and associations
│   │   ├── migrations/
│   │   ├── seeders/             # users, stages, fail reasons
│   │   ├── middleware/          # auth, role check, validate, errors
│   │   ├── validation/          # Zod schemas
│   │   ├── domain/              # pure rules (stage order, failure rate)
│   │   ├── config/              # env and database
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   └── README.md
├── frontend/                    # PRESENTATION TIER (branch: frontend)
│   ├── src/
│   │   ├── api/                 # axios instance and endpoint modules
│   │   ├── components/          # shared UI, shadcn primitives in components/ui
│   │   ├── context/             # auth
│   │   ├── pages/               # admin/ and manager/
│   │   └── routes/              # protected routes
│   └── vite.config.ts
├── .github/workflows/ci.yml
├── PLAN.md
├── SRS.md
└── README.md
```

### 2.1 Three-tier architecture

| Tier | Folder | Owns | Never does |
|---|---|---|---|
| Presentation | `frontend/` | Screens, forms, routing, client-side validation, rendering | Talk to the database, hold business rules |
| Application | `backend/src` | HTTP handling, validation, business rules, transactions, auth | Render HTML, run raw browser logic |
| Data | Neon PostgreSQL + `models/`, `migrations/` | Tables, foreign keys, unique constraints, indexes | Contain business decisions |

Inside the application tier the call direction is one-way:
`routes → controllers → services → models`. Controllers translate HTTP and
validate input, services own the business rules, the transaction boundaries and
every Sequelize query, and the models describe the tables.

### 2.2 Branch strategy

`main` holds the documents. The application tier is built on the `backend`
branch and the presentation tier on the `frontend` branch; both are wired
together and merged at integration time, so neither side blocks the other while
it is being built.

---

## 3. Build phases

### Phase 0: Setup and early deploy (Days 1 to 3)
- [ ] Create the GitHub repo and folders
- [ ] Set up the Express app, Sequelize, and database connection
- [ ] Set up the React app with Tailwind and shadcn/ui (preset `bIm50am`, Vite template)
- [ ] Deploy a "hello" API to **Render** and a blank app to **Vercel**
- [ ] Connect them (`VITE_API_URL`, CORS with `CLIENT_URL`)
- [ ] Add the GitHub Actions workflow (lint and test)

> Deploy on day one so hosting problems show up early, not at the end.

### Phase 1: Foundation (Week 1 to 2)
- [ ] Models and migrations for users, suppliers, plants, die types, stages, batches
- [ ] Login, JWT, role middleware (admin/manager)
- [ ] Seed the first admin user
- [ ] Admin CRUD: users (managers), suppliers, plants, stages, die types
- [ ] Admin: raw material batches (unique per supplier)
- [ ] Frontend: login, layout, protected routes, admin pages

**Done when:** an Admin can log in, add the 3 suppliers, a plant, stages and a batch.

### Phase 2: Production flow (Week 3 to 4)
- [ ] Jobs and stage log models
- [ ] Create job (job no., die type, plant, batch)
- [ ] Stage action endpoint, inside one database **transaction**: validate current stage, save the log, advance or end the job
- [ ] Fail requires a reason category
- [ ] Jobs list with filters
- [ ] Job detail page with the **stage tracker** (large Pass and Fail buttons, confirm dialog, fail reason modal)
- [ ] Tests for stage rules (cannot skip a stage, cannot mark after fail, cannot edit logs)

**Done when:** a Manager can run one job from Stage 1 to the end, with time and user saved at every step.

### Phase 3: Traceability (Week 5)
- [ ] Search by job number, batch number and supplier
- [ ] Trace view: supplier, batch, stage timeline, fail point and reason
- [ ] Batch view: all jobs from the batch with results
- [ ] Print or PDF export of a trace

**Done when:** entering any failed job number shows the supplier in one screen.

### Phase 4: Analytics (Week 6)
- [ ] Failure rate per supplier, per batch, by stage, by reason (always with job counts)
- [ ] Date, plant and die type filters
- [ ] Admin and Manager dashboards
- [ ] Supplier scorecard with monthly trend
- [ ] CSV or Excel export

**Done when:** report numbers match a hand count on seeded test data.

### Phase 5: Imported dies and audit (Week 7)
- [ ] Imported dies register (separate table and screens)
- [ ] Confirm imported dies are excluded from every report
- [ ] Audit log for all changes, Admin viewer
- [ ] Admin-only correction of a stage log (audit logged)

### Phase 6: Polish and release (Week 8)
- [ ] Responsive and phone testing on a real device
- [ ] Loading, empty and error states
- [ ] Optional: photo upload on failed stages, QR codes, threshold alerts
- [ ] Seed realistic demo data
- [ ] README with screenshots, setup steps and live links
- [ ] Final security checklist

---

## 4. API outline

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `GET /auth/me`, `PATCH /auth/password` |
| Users (admin) | `GET/POST /users`, `PATCH /users/:id` |
| Suppliers (admin) | `GET/POST /suppliers`, `PATCH /suppliers/:id` |
| Plants (admin) | `GET/POST /plants`, `PATCH /plants/:id` |
| Stages (admin) | `GET/POST /stages`, `PATCH /stages/:id`, `PATCH /stages/reorder` |
| Die types (admin) | `GET/POST /die-types`, `PATCH /die-types/:id` |
| Batches | `GET /batches`, `POST /batches` (admin), `PATCH /batches/:id` (admin), `GET /batches/:id/jobs` |
| Jobs | `GET /jobs`, `POST /jobs` (manager), `GET /jobs/:id` |
| Stage action | `POST /jobs/:id/stages/current` with `{ result, failCategoryId, note }` |
| Trace | `GET /trace/job/:jobNo`, `GET /trace/batch/:batchNo`, `GET /trace/supplier/:id` |
| Reports | `GET /reports/supplier-failure`, `/batch-failure`, `/stage-failure`, `/reasons` |
| Imported dies (admin) | `GET/POST /imported-dies`, `PATCH /imported-dies/:id` |
| Audit (admin) | `GET /audit-logs` |

---

## 5. Core logic to get right

**Stage action (the heart of the system)**, in one transaction:
1. Load the job and confirm status is In Progress.
2. Confirm the stage being marked is the job's current stage.
3. If result is Fail, require a reason category.
4. Insert the stage log with the user and server timestamps.
5. If Pass and not last stage, set `current_stage_id` to the next stage.
6. If Pass and last stage, set status to Completed.
7. If Fail, set status to Failed.
8. Write the audit entry.

**Failure rate**
```
failure_rate = failed_jobs / (completed_jobs + failed_jobs)
```
In-progress jobs are excluded. Show the counts next to the percentage.

**Imported dies:** keep in their own table with no foreign key to jobs or batches, so they cannot leak into analytics.

---

## 6. Deployment guide (Vercel and Render)

### Render (backend)
1. New **Web Service**, connect the GitHub repo, root directory `backend`.
2. Build command `npm install`, start command `node server.js`.
3. Add a Render **PostgreSQL** (or use a Neon URL).
4. Environment variables:
   - `DATABASE_URL`
   - `JWT_SECRET`
   - `CLIENT_URL` (your Vercel URL)
   - `NODE_ENV=production`
5. Run migrations on deploy (for example in the start command or a pre-deploy command).
6. Add a `/health` endpoint.

### Vercel (frontend)
1. Import the repo, root directory `frontend`, framework Vite.
2. Environment variable: `VITE_API_URL` (your Render URL).
3. Add a rewrite so React Router paths work on refresh (`vercel.json` with a rewrite to `/index.html`).

### Free tier notes
- The free Render web service **sleeps when idle**, so the first request can be slow. Show a loading message.
- Free Render Postgres has had a **time limit**. Check current terms, or use Neon for the database.
- For real factory use, move to a paid plan and turn on database backups.

---

## 7. Testing plan

| Type | What |
|---|---|
| Unit | Stage service rules, failure rate calculation |
| API | Auth, role blocking, job creation, stage action, trace, reports (Supertest) |
| UI | Login, create job, Pass and Fail flow |
| Manual | Full run on a phone: batch, job, all stages, fail case, trace, report |
| Data check | Seed known data and compare report numbers by hand |

---

## 8. Risks and answers

| Risk | Answer |
|---|---|
| Unclear business rules (see SRS open issues) | Confirm OI-1 to OI-4 before Phase 2 |
| Wrong data entry by managers | Confirm dialogs, Admin-only corrections, audit log |
| Misleading rates on few jobs | Always show job counts, add a minimum sample note |
| Free hosting limits | Document them, plan a paid upgrade for production |
| Scope growth | Build Must items first, Could items only after Phase 6 |

---

## 9. Decisions needed before Phase 2

1. Can one die use more than one material batch or supplier? (If yes, add a `job_materials` table.)
2. On a failed stage, is the die scrapped or can it be reworked?
3. Are the stages the same for every die type?
4. What are the fail reason categories?

---

## 10. Showcase checklist (for portfolio and LinkedIn)

- [ ] Live demo links (Vercel frontend, Render API)
- [ ] Demo logins for Admin and Manager in the README
- [ ] ER diagram and architecture diagram
- [ ] Screenshots of the stage tracker, trace view and supplier dashboard
- [ ] Short write-up of the problem, your solution and what you learned
- [ ] Seed script that fills realistic demo data in one command

---

## 11. Next steps

1. Confirm the open decisions in section 9.
2. Draw the ER diagram from the SRS data model.
3. Start Phase 0: repo, first deploy, CI.
