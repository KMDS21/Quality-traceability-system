# Software Requirements Specification (SRS)

## Die Traceability & Quality Tracking System (DTQS)

| | |
|---|---|
| **Version** | 1.0 (Draft) |
| **Date** | 02 December 2026 |
| **Document type** | Software Requirements Specification (IEEE 830 style) |
| **Deployment** | Vercel (frontend), Render (backend and database) |

---

## 1. Introduction

### 1.1 Purpose
This document defines the requirements for DTQS, a web application that links every die produced in a factory to the supplier raw material batch it was made from, and records the result of every production stage. Its main goal is to answer one question: **when a final die fails, which supplier's material was involved?**

### 1.2 Problem statement
The factory buys raw material from **three suppliers**. The material goes through **multiple processing steps** and is used to make dies for other products. Some final dies fail, but today there is no way to tell which supplier's material was used for a failed die. Without that link, the company cannot compare suppliers or act on bad material.

### 1.3 Scope
DTQS will:
- Record suppliers, plants and raw material batches (Admin).
- Let a manager create production jobs linked to a material batch.
- Track each job stage by stage with Pass/Fail results, reasons, user and time.
- Trace any die or job back to its supplier and batch, and any batch forward to all its jobs.
- Show failure analytics by supplier, batch, stage and reason.
- Keep **imported dies** in a separate register, outside the production line.

DTQS will **not** (in version 1.0):
- Control machines or connect to factory hardware.
- Manage stock levels, purchasing, payments or payroll.
- Plan or schedule production.

### 1.4 Definitions

| Term | Meaning |
|---|---|
| **Die** | The tooling item produced by the factory. |
| **Raw material batch (lot)** | One delivery of raw material from one supplier, identified by a batch number. |
| **Job** | One production run of a die, identified by a job number entered by the manager. |
| **Stage** | One processing step in the production line. |
| **Stage log** | The saved record of one stage of one job. |
| **Imported die** | A die bought in finished form. It does not enter the production line. |
| **Admin / Manager** | The two user roles. |

### 1.5 Intended readers
The project owner and developer, the factory management, and anyone testing or maintaining the system.

---

## 2. Overall Description

### 2.1 Product perspective
A standalone, browser-based system with a React frontend, a Node.js REST API and a PostgreSQL database. It does not depend on any existing factory software.

### 2.2 User roles

| Role | Responsibilities |
|---|---|
| **Admin** | Adds suppliers, plants, raw material batches, process stages and die types. Creates manager accounts. Manages the imported die register. Views all reports. |
| **Manager** | Adds production jobs (job number entered manually). Tracks each job through the stages. Marks every stage Pass or Fail, with a reason on Fail. Views job history and traceability. |

### 2.3 Operating environment
- Any modern browser on desktop, tablet or phone (managers use it on the shop floor).
- Frontend hosted on Vercel, backend and PostgreSQL on Render.

### 2.4 Assumptions and dependencies
1. **A job uses material from exactly one batch.** (See open issue OI-1.)
2. The number and order of stages is the same for all dies, and is set by the Admin.
3. A failed stage ends the job as Failed. (See open issue OI-2 for rework.)
4. Managers have internet access on the floor.
5. Job numbers come from the factory's own system and are typed in manually.

### 2.5 Constraints
- Deployment is on **Vercel and Render only** (no AWS).
- Stack: React, Node.js/Express, PostgreSQL.
- All timestamps are created by the server, not typed in by users.

---

## 3. Functional Requirements

Priority: **M** = Must have, **S** = Should have, **C** = Could have.

### 3.1 Authentication and access control

| ID | Requirement | Priority |
|---|---|---|
| FR-1.1 | Users log in with email and password. | M |
| FR-1.2 | The system issues a token on login and restricts every API route by role. | M |
| FR-1.3 | The Admin can create, edit, deactivate and reset the password of manager accounts. | M |
| FR-1.4 | Users can change their own password. | S |
| FR-1.5 | Deactivated users cannot log in, but their past records remain. | M |

### 3.2 Supplier management (Admin)

| ID | Requirement | Priority |
|---|---|---|
| FR-2.1 | Admin can add, edit and deactivate suppliers (name, contact, notes). | M |
| FR-2.2 | Suppliers are never hard-deleted once any batch refers to them. | M |

### 3.3 Plant management (Admin)

| ID | Requirement | Priority |
|---|---|---|
| FR-3.1 | Admin can add, edit and deactivate factory plants (name, location). | M |

### 3.4 Raw material batch management (Admin)

| ID | Requirement | Priority |
|---|---|---|
| FR-4.1 | Admin can add a batch with: supplier, batch number, material type, received date, quantity and unit, plant, remarks. | M |
| FR-4.2 | Batch number must be unique per supplier. | M |
| FR-4.3 | Once a job uses a batch, its supplier and batch number can no longer be changed. | M |
| FR-4.4 | Admin can mark a batch as Quarantined or Closed so it cannot be selected for new jobs. | S |
| FR-4.5 | Admin can attach a supplier certificate or test report (PDF or image) to a batch. | C |

### 3.5 Process stage and die type setup (Admin)

| ID | Requirement | Priority |
|---|---|---|
| FR-5.1 | Admin can define process stages with a name and order number, and change the order. | M |
| FR-5.2 | A stage that has been used in a job can be deactivated but not deleted. | M |
| FR-5.3 | Admin can maintain a list of die types used when creating jobs. | S |

### 3.6 Job management (Manager)

| ID | Requirement | Priority |
|---|---|---|
| FR-6.1 | Manager can create a job by entering a **job number** (unique), die type, plant and **material batch**. | M |
| FR-6.2 | A job cannot be created without a batch. | M |
| FR-6.3 | A new job starts as **In Progress** at the first stage. | M |
| FR-6.4 | Manager can view a list of jobs filtered by status, plant, date, supplier and batch. | M |
| FR-6.5 | Manager can add notes to a job. | S |
| FR-6.6 | A job number cannot be edited after creation. Only the Admin can correct mistakes, and the change is audit logged. | S |

### 3.7 Stage tracking (Manager)

| ID | Requirement | Priority |
|---|---|---|
| FR-7.1 | The job screen shows all stages, the current stage, and the saved result of finished stages. | M |
| FR-7.2 | At the current stage the manager presses **Pass** or **Fail**. | M |
| FR-7.3 | On **Fail**, a reason category (dropdown) is required, plus an optional note. | M |
| FR-7.4 | On every button click the system saves: result, reason, manager, start time and completion time. | M |
| FR-7.5 | After **Pass**, the job moves to the next stage automatically. | M |
| FR-7.6 | After **Fail**, the job status becomes **Failed** and no later stage can be marked. | M |
| FR-7.7 | After **Pass** on the last stage, the job status becomes **Completed**. | M |
| FR-7.8 | A saved stage log cannot be edited or deleted by a manager. A correction must be made by the Admin and is audit logged. | M |
| FR-7.9 | The manager must confirm the action before it is saved (prevents accidental taps). | S |
| FR-7.10 | The manager can attach a photo to a failed stage. | C |
| FR-7.11 | Rework: a failed stage can be retried, with the retry count saved. | C |

### 3.8 Imported dies (Admin)

| ID | Requirement | Priority |
|---|---|---|
| FR-8.1 | Admin can register imported dies with: reference number, die type, source or vendor, import date, quantity, status, remarks. | M |
| FR-8.2 | Imported dies are **not** linked to jobs, batches or suppliers, and are **excluded from all failure analytics**. | M |
| FR-8.3 | Imported dies are shown in their own list, clearly labelled "Imported". | M |
| FR-8.4 | Admin can record usage or issue status of imported dies. | S |

### 3.9 Traceability

| ID | Requirement | Priority |
|---|---|---|
| FR-9.1 | Search by **job number**: shows die type, plant, supplier, batch, and the full stage history with results, reasons, users and times. | M |
| FR-9.2 | Search by **batch number**: shows the supplier and every job made from the batch with its final result. | M |
| FR-9.3 | Search by **supplier**: shows all batches and a summary of their jobs. | M |
| FR-9.4 | A trace result can be printed or exported as PDF. | S |

### 3.10 Analytics and reports

| ID | Requirement | Priority |
|---|---|---|
| FR-10.1 | **Failure rate per supplier** = failed jobs ÷ finished jobs (Completed + Failed). In-progress jobs are excluded. | M |
| FR-10.2 | Failure rate per **batch**. | M |
| FR-10.3 | Failures **by stage** (which stage fails most). | M |
| FR-10.4 | Failures **by reason category**. | M |
| FR-10.5 | Every rate is shown **together with the job count** behind it, so small samples are not misleading. | M |
| FR-10.6 | All reports can be filtered by date range, plant and die type. | M |
| FR-10.7 | Supplier scorecard with monthly trend. | S |
| FR-10.8 | Export reports to CSV or Excel. | S |
| FR-10.9 | Alert on the dashboard when a supplier or batch failure rate crosses an Admin-defined threshold. | C |

### 3.11 Dashboard

| ID | Requirement | Priority |
|---|---|---|
| FR-11.1 | Admin dashboard: jobs by status, supplier failure comparison, recent failures, active batches. | M |
| FR-11.2 | Manager dashboard: jobs in progress, jobs waiting at each stage, today's completed and failed counts. | M |

### 3.12 Audit log

| ID | Requirement | Priority |
|---|---|---|
| FR-12.1 | The system logs every create, update and deactivate action with user, time, record and old and new values. | M |
| FR-12.2 | Only the Admin can view the audit log. | M |

---

## 4. Non-Functional Requirements

### 4.1 Security
- NFR-1: Passwords are stored hashed (bcrypt), never in plain text.
- NFR-2: All traffic uses HTTPS.
- NFR-3: Role-based access is enforced on the **server**, not only hidden in the UI.
- NFR-4: All input is validated and database queries are parameterised (no SQL injection).
- NFR-5: CORS allows only the deployed frontend domain.
- NFR-6: Secrets (database URL, token secret) live in environment variables, never in the repository.
- NFR-7: Login attempts are rate limited.

### 4.2 Data integrity
- NFR-8: Stage logs are append-only for normal users.
- NFR-9: Timestamps are generated by the server.
- NFR-10: Foreign keys prevent orphaned records (a job always has a valid batch, a batch always has a valid supplier).
- NFR-11: The database is backed up regularly.

### 4.3 Performance
- NFR-12: Normal pages load in under 3 seconds and button actions respond in under 1 second on a standard connection, once the server is awake.
- NFR-13: Report queries stay fast for at least 50,000 jobs (use indexes on batch, supplier, status and date).

### 4.4 Usability
- NFR-14: The UI is responsive and works on a phone, with large Pass and Fail buttons suitable for shop-floor use.
- NFR-15: A manager can complete a stage in no more than two taps plus the reason on a failure.
- NFR-16: Clear error messages and loading states everywhere.

### 4.5 Reliability and availability
- NFR-17: On a free Render plan the API may sleep after inactivity. This is acceptable for a demo only. Production use requires a paid plan.
- NFR-18: A failed save must never leave a job in a half-updated state (use database transactions).

### 4.6 Maintainability
- NFR-19: Layered backend code (routes, controllers, services, models) with automated tests for the core stage logic.
- NFR-20: Database schema is managed by migrations.
- NFR-21: A README explains setup, environment variables and deployment.

---

## 5. External Interface Requirements

### 5.1 User interface
Main screens: Login, Dashboard, Suppliers, Plants, Material Batches, Stages, Die Types, Jobs list, Job detail with stage tracker, Trace search, Reports, Imported Dies, Users, Audit Log.

### 5.2 Software interfaces
- REST API (JSON) between frontend and backend.
- PostgreSQL via an ORM (Sequelize).
- Optional: Cloudinary or Supabase Storage for photos and certificates.

### 5.3 Hardware interfaces
None in version 1.0. QR code scanning (camera) is a future option.

---

## 6. Data Requirements

### 6.1 Main entities

| Entity | Key fields |
|---|---|
| `users` | id, name, email, password_hash, role (admin/manager), is_active |
| `suppliers` | id, name, contact, notes, is_active |
| `plants` | id, name, location, is_active |
| `material_batches` | id, supplier_id, batch_no, material_type, received_date, quantity, unit, plant_id, status, remarks |
| `die_types` | id, name, is_active |
| `process_stages` | id, name, order_no, is_active |
| `jobs` | id, job_no, die_type_id, plant_id, material_batch_id, status, current_stage_id, notes, created_by, created_at, finished_at |
| `job_stage_logs` | id, job_id, stage_id, result (pass/fail), fail_category, fail_note, performed_by, started_at, completed_at |
| `fail_reasons` | id, name (reason categories) |
| `imported_dies` | id, ref_no, die_type, source, import_date, quantity, status, remarks |
| `audit_logs` | id, user_id, action, entity, entity_id, old_value, new_value, created_at |

### 6.2 Key relationships
- One supplier has many batches.
- One batch has many jobs.
- One job has one stage log per stage.
- `imported_dies` has **no relation** to jobs or batches.

### 6.3 Data rules
- `job_no` is unique.
- `(supplier_id, batch_no)` is unique.
- A job can have only one log per stage.
- A job's `material_batch_id` cannot change after the first stage is logged.

---

## 7. Key Use Cases

### UC-1: Record a material batch (Admin)
1. Admin opens Material Batches and chooses Add.
2. Selects the supplier, enters batch number, material, date, quantity and plant.
3. System validates and saves the batch.

### UC-2: Create and run a job (Manager)
1. Manager enters the job number, die type, plant and picks the material batch.
2. System creates the job at Stage 1.
3. At each stage, the manager presses **Pass** or **Fail**.
4. On Fail, the manager selects a reason and the job ends as Failed.
5. After the last Pass, the job is Completed.

### UC-3: Find the supplier behind a failed die
1. Manager or Admin searches the job number.
2. System shows the batch, supplier, and the stage where it failed with the reason.
3. User opens the batch to see all other jobs from the same batch and their results.

### UC-4: Compare suppliers (Admin)
1. Admin opens Reports and sets a date range.
2. System shows failure rate, job count and top failure reasons for each supplier.

---

## 8. Acceptance Criteria (summary)

1. A manager cannot create a job without choosing a batch.
2. Pressing Pass or Fail saves the user and server time and moves the job correctly.
3. A Fail without a reason is rejected.
4. A manager cannot edit a saved stage log.
5. Searching any job number shows its supplier, batch and full stage history.
6. Supplier failure rates match a manual count on test data.
7. Imported dies never appear in any failure report.
8. A manager cannot open any Admin-only page or API route.

---

## 9. Open Issues

| # | Question | Impact |
|---|---|---|
| OI-1 | Can one die use material from more than one batch or supplier? | If yes, jobs need a many-to-many link to batches (a `job_materials` table), and failure attribution must be shared between suppliers. |
| OI-2 | When a stage fails, is the die scrapped, or can it be reworked and retried? | Decides whether Fail always ends the job (FR-7.6) or FR-7.11 becomes a Must. |
| OI-3 | Is the stage list the same for every die type? | If not, stages must be linked to die types. |
| OI-4 | What are the fail reason categories? (for example crack, dimension error, surface defect) | Needed to seed the `fail_reasons` list. |
| OI-5 | Does the factory need the system to be always available? | Decides free versus paid hosting. |

---

## 10. Future Enhancements
- QR code on each job or die, scanned on the floor.
- Photo evidence on failed stages.
- Email or SMS alerts when a failure rate crosses a limit.
- Installable mobile app (PWA).
- Supplier-facing report sharing.
- Machine and operator tracking, to separate material problems from process problems.
