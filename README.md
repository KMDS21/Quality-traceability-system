# Die Traceability & Quality Tracking System (DTQS)

A web application that traces every failed die back to the supplier raw material batch it came from.

The factory buys raw material from three suppliers, processes it through several stages, and produces dies. When a die fails, DTQS answers one question: **which supplier's material was involved?**

## Status

Design phase. The application has not been built yet.

## Documents

| Document | Contents |
|---|---|
| [SRS.md](SRS.md) | Software requirements specification: roles, functional and non-functional requirements, data model |
| [PLAN.md](PLAN.md) | Tech stack, repository structure, build phases, API outline, deployment guide |
| [DIAGRAMS.md](DIAGRAMS.md) | ER diagram, architecture, use cases, job lifecycle, stage action sequence |

## Planned stack

| Layer | Choice |
|---|---|
| Frontend (presentation tier) | React 19 + TypeScript (Vite), React Router, Tailwind CSS v4, shadcn/ui, Recharts |
| Backend (application tier) | Node.js, Express, Sequelize, JWT, bcryptjs, Zod |
| Database (data tier) | PostgreSQL on Neon |
| Hosting | Vercel (frontend), Render (API) |

## Repository layout

```
backend/    Application tier: routes, controllers, services, repositories, models
frontend/   Presentation tier (branch: frontend)
```

The backend is layered so that controllers only translate HTTP, services own the
business rules and transactions, and repositories own every database query.

## Roles

- **Admin** manages suppliers, plants, material batches, stages, die types, users and the imported die register, and views all reports.
- **Manager** creates production jobs and marks each stage Pass or Fail.
