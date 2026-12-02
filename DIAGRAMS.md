# DTQS Diagrams

Die Traceability & Quality Tracking System. All diagrams are written in Mermaid, so they render on GitHub, in VS Code (Markdown Preview Mermaid Support extension) and at mermaid.live.

Contents: 1. ER diagram, 2. System architecture, 3. Use cases, 4. Job lifecycle, 5. Stage action sequence, 6. Traceability flow, 7. Data rules.

---

## 1. Entity Relationship (ER) diagram

```mermaid
erDiagram
    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        string role "admin or manager"
        boolean is_active
    }
    SUPPLIERS {
        int id PK
        string name UK
        string contact
        string notes
        boolean is_active
    }
    PLANTS {
        int id PK
        string name UK
        string location
        boolean is_active
    }
    MATERIAL_BATCHES {
        int id PK
        int supplier_id FK
        int plant_id FK
        string batch_no "unique per supplier"
        string material_type
        date received_date
        decimal quantity
        string unit
        string status "active, quarantined, closed"
        string remarks
    }
    DIE_TYPES {
        int id PK
        string name UK
        boolean is_active
    }
    PROCESS_STAGES {
        int id PK
        string name
        int order_no UK
        boolean is_active
    }
    FAIL_REASONS {
        int id PK
        string name UK
    }
    JOBS {
        int id PK
        string job_no UK
        int die_type_id FK
        int plant_id FK
        int material_batch_id FK
        int current_stage_id FK
        int created_by FK
        string status "in_progress, completed, failed"
        string notes
        datetime created_at
        datetime finished_at
    }
    JOB_STAGE_LOGS {
        int id PK
        int job_id FK
        int stage_id FK
        int performed_by FK
        int fail_reason_id FK
        string result "pass or fail"
        string fail_note
        datetime started_at
        datetime completed_at
    }
    IMPORTED_DIES {
        int id PK
        string ref_no UK
        string die_type
        string source
        date import_date
        int quantity
        string status
        string remarks
    }
    AUDIT_LOGS {
        int id PK
        int user_id FK
        string action
        string entity
        int entity_id
        json old_value
        json new_value
        datetime created_at
    }

    SUPPLIERS ||--o{ MATERIAL_BATCHES : supplies
    PLANTS ||--o{ MATERIAL_BATCHES : receives
    PLANTS ||--o{ JOBS : runs
    MATERIAL_BATCHES ||--o{ JOBS : used_in
    DIE_TYPES ||--o{ JOBS : classifies
    PROCESS_STAGES ||--o{ JOBS : current_stage
    USERS ||--o{ JOBS : creates
    JOBS ||--o{ JOB_STAGE_LOGS : has
    PROCESS_STAGES ||--o{ JOB_STAGE_LOGS : logged_at
    FAIL_REASONS ||--o{ JOB_STAGE_LOGS : explains
    USERS ||--o{ JOB_STAGE_LOGS : performs
    USERS ||--o{ AUDIT_LOGS : makes
```

**Notes**
- `IMPORTED_DIES` has no relationship lines on purpose. Imported dies never enter the production line, so they can never appear in supplier failure analytics.
- The chain that answers the main question is: `JOB_STAGE_LOGS` (fail) → `JOBS` → `MATERIAL_BATCHES` → `SUPPLIERS`.
- If one die can use several batches (open issue OI-1 in the SRS), replace `JOBS.material_batch_id` with a `JOB_MATERIALS` table (`job_id`, `material_batch_id`).

---

## 2. System architecture

```mermaid
flowchart LR
    subgraph P["Presentation tier<br/>React on Vercel"]
        UI["Screens and forms<br/>React + TypeScript + shadcn/ui"]
        CLIENT["Axios API client"]
        UI --> CLIENT
    end

    subgraph A["Application tier<br/>Express on Render"]
        R["Routes"] --> C["Controllers"]
        C --> S["Services<br/>rules + transactions"]
        S --> RP["Repositories"]
    end

    subgraph D["Data tier<br/>Neon PostgreSQL"]
        DB[("Tables, keys,<br/>constraints, indexes")]
    end

    CLIENT -->|"REST + JWT over HTTPS"| R
    RP --> DB
    MIG["Migrations + seeders"] --> DB

    GH["GitHub repository"] -->|auto deploy| UI
    GH -->|auto deploy| A
    GH --> CI["GitHub Actions<br/>lint and test"]
```

The application tier is strictly one-way: `routes → controllers → services →
repositories → models`. A controller never runs a query; a repository never
decides a business rule.

---

## 3. Use case diagram

```mermaid
flowchart LR
    A(["Admin"])
    M(["Manager"])

    subgraph SYS["DTQS"]
        direction TB
        UC1["Manage managers (users)"]
        UC2["Manage suppliers"]
        UC3["Manage plants"]
        UC4["Add raw material batch"]
        UC5["Define process stages and die types"]
        UC6["Register imported dies"]
        UC7["View audit log"]
        UC8["Create job (job no + batch)"]
        UC9["Mark stage Pass / Fail"]
        UC10["Trace job, batch or supplier"]
        UC11["View failure reports and dashboard"]
        UC12["Export reports"]
    end

    A --> UC1
    A --> UC2
    A --> UC3
    A --> UC4
    A --> UC5
    A --> UC6
    A --> UC7
    A --> UC10
    A --> UC11
    A --> UC12

    M --> UC8
    M --> UC9
    M --> UC10
    M --> UC11
```

---

## 4. Job lifecycle (state diagram)

```mermaid
stateDiagram-v2
    [*] --> InProgress : Manager creates job at stage 1
    InProgress --> InProgress : Pass on a stage, move to next stage
    InProgress --> Completed : Pass on the last stage
    InProgress --> Failed : Fail with reason
    Completed --> [*]
    Failed --> [*]
```

---

## 5. Stage action (sequence diagram)

What happens when the manager presses Pass or Fail.

```mermaid
sequenceDiagram
    actor M as Manager
    participant UI as React UI
    participant API as Express API
    participant DB as PostgreSQL

    M->>UI: Press Pass or Fail (reason if Fail)
    UI->>UI: Confirm dialog
    UI->>API: POST /jobs/:id/stages/current (result, reason)
    API->>API: Check token and manager role
    API->>DB: BEGIN transaction
    API->>DB: Load job, check status is in_progress
    API->>API: Check this is the current stage, reason present if Fail
    API->>DB: Insert job_stage_logs (user, started_at, completed_at)
    alt Fail
        API->>DB: Set job status to failed, set finished_at
    else Pass, not last stage
        API->>DB: Set current_stage_id to next stage
    else Pass, last stage
        API->>DB: Set job status to completed, set finished_at
    end
    API->>DB: Insert audit_logs
    API->>DB: COMMIT
    API-->>UI: Updated job
    UI-->>M: Show saved result and next stage
```

---

## 6. Production and traceability flow

```mermaid
flowchart TD
    S1["Supplier A / B / C"] --> RB["Raw material batch<br/>(batch no, date, qty)<br/>added by Admin"]
    RB --> J["Job created by Manager<br/>(job no + batch)"]
    J --> ST1["Stage 1: Pass / Fail"]
    ST1 -->|Pass| ST2["Stage 2: Pass / Fail"]
    ST2 -->|Pass| STN["... Final stage: Pass / Fail"]
    STN -->|Pass| OK["Die Completed"]
    ST1 -->|Fail + reason| F["Die Failed"]
    ST2 -->|Fail + reason| F
    STN -->|Fail + reason| F

    F --> TR["Trace: job no"]
    TR --> TB["Batch"]
    TB --> TS["Supplier"]
    TB --> OJ["All other jobs from the same batch"]

    IMP["Imported dies<br/>(separate register)"] -.->|"not in production line,<br/>excluded from analytics"| X["No link to jobs"]
```

---

## 7. Key data rules

| Rule | Where |
|---|---|
| `job_no` is unique | `JOBS` |
| `batch_no` is unique per supplier | `MATERIAL_BATCHES` (unique on `supplier_id`, `batch_no`) |
| One log per stage per job | `JOB_STAGE_LOGS` (unique on `job_id`, `stage_id`) |
| Fail requires a reason | Checked in the stage service and a database check constraint |
| Batch cannot change after the first stage is logged | Stage service and Admin-only correction with audit log |
| Imported dies are never joined to jobs | `IMPORTED_DIES` has no foreign keys to production tables |
| Failure rate = failed ÷ (completed + failed) | Reports service, in-progress jobs excluded |

### Suggested indexes
- `jobs (material_batch_id)`, `jobs (status)`, `jobs (created_at)`
- `job_stage_logs (job_id)`, `job_stage_logs (stage_id, result)`
- `material_batches (supplier_id)`
