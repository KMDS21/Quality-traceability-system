export type Role = "admin" | "manager"

export interface User {
  id: number
  name: string
  email: string
  role: Role
  isActive: boolean
}

export interface Supplier {
  id: number
  name: string
  notes?: string | null
  isActive: boolean
}

export interface Plant {
  id: number
  name: string
  location?: string | null
  isActive: boolean
}

export interface DieType {
  id: number
  name: string
  isActive: boolean
}

export type Complexity = "none" | "simple" | "medium" | "complex"

export interface PlateType {
  id: number
  dieTypeId: number
  name: string
  hasComplexity: boolean
  sortOrder: number
  isActive: boolean
  dieType?: Pick<DieType, "id" | "name">
}

export interface ProcessTemplateStage {
  id: number
  templateId: number
  stageId: number
  orderNo: number
  plannedHours: string | number
  stage?: ProcessStage
}

export interface ProcessTemplate {
  id: number
  plateTypeId: number
  complexity: Complexity
  isActive: boolean
  plateType?: PlateType
  stages: ProcessTemplateStage[]
}

export interface Workstation {
  id: number
  name: string
  location?: string | null
  isActive: boolean
}

export interface ProcessStage {
  id: number
  name: string
  orderNo: number
  workstationId?: number | null
  workstation?: Workstation | null
  isActive: boolean
}

export interface FailReason {
  id: number
  name: string
  isActive: boolean
}

export interface JobStage {
  id: number
  jobId: number
  stageId: number
  orderNo: number
  plannedHours?: string | number | null
  stage: ProcessStage
}

export interface MaterialBatch {
  id: number
  materialType: string
  status: "active" | "quarantined" | "closed"
  remarks?: string | null
  supplier?: Pick<Supplier, "id" | "name">
}

export type JobStatus = "in_progress" | "completed" | "failed"

export interface StageLog {
  id: number
  result: "pass" | "fail"
  attemptNo: number
  failNote?: string | null
  startedAt: string
  completedAt: string
  stage: ProcessStage
  performer: { id: number; name: string }
  failReason?: { id: number; name: string } | null
}

export interface Reference {
  id: number
  referenceNo: string
  notes?: string | null
  sectionCount?: number
  createdAt?: string
  creator?: { id: number; name: string } | null
}

export interface SectionDie {
  id: number
  jobNo: string
  dieNo: number
  status: JobStatus
  currentStage?: ProcessStage | null
  currentStageStartedAt?: string | null
  finishedAt?: string | null
  createdAt: string
}

export interface SectionProgress {
  total: number
  completed: number
  failed: number
  inProgress: number
}

export interface Section {
  id: number
  referenceId: number
  sectionNo: string
  dieTypeId: number
  plateTypeId?: number | null
  complexity: Complexity
  plantId: number
  materialBatchId: number
  templateId?: number | null
  rackNo?: string | null
  notes?: string | null
  reference?: Pick<Reference, "id" | "referenceNo"> | null
  dieType?: Pick<DieType, "id" | "name"> | null
  plateType?: Pick<PlateType, "id" | "name" | "hasComplexity"> | null
  plant?: Pick<Plant, "id" | "name" | "location"> | null
  batch?: MaterialBatch | null
  template?: Pick<ProcessTemplate, "id" | "complexity"> | null
  dies: SectionDie[]
  progress: SectionProgress
  createdAt: string
}

export interface SectionReport {
  section: Section
  jobs: Job[]
}

export interface Job {
  id: number
  jobNo: string
  sectionId?: number | null
  dieNo?: number | null
  section?: {
    id: number
    referenceId: number
    sectionNo: string
    rackNo?: string | null
    reference?: { id: number; referenceNo: string } | null
  } | null
  status: JobStatus
  notes?: string | null
  hardness?: string | null
  currentStage?: ProcessStage | null
  currentStageStartedAt?: string | null
  finishedAt?: string | null
  createdAt: string
  batch: MaterialBatch
  dieType: DieType
  plateType?: PlateType | null
  complexity?: Complexity
  templateId?: number | null
  plant: Plant
  creator: { id: number; name: string }
  logs?: StageLog[]
  stageSequence?: JobStage[]
}

export interface JobOptions {
  batches: MaterialBatch[]
  dieTypes: DieType[]
  plants: Plant[]
  plateTypes: PlateType[]
  templates: ProcessTemplate[]
  stages: ProcessStage[]
}

export interface ListMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ApiList<T> {
  data: T[]
  meta: ListMeta
}

export interface SupplierFailure {
  id: number
  name: string
  finished_jobs: number
  failed_jobs: number
  in_progress_jobs: number
  failure_rate: number | null
}

export interface BatchFailure {
  id: number
  material_type: string
  status: string
  supplier_id: number
  supplier_name: string
  finished_jobs: number
  failed_jobs: number
  failure_rate: number | null
}

export interface StageFailure {
  id: number
  name: string
  order_no: number
  total_actions: number
  failed_actions: number
  failure_rate: number | null
}

export interface ReasonFailure {
  id: number
  name: string
  failures: number
}

export interface DashboardData {
  jobs: {
    inProgress: number
    completed: number
    failed: number
    total: number
  }
  waiting: { stage_id: number; name: string; jobs: number }[]
  recentFailures: Job[]
  activeBatches: number
  importedDies: number
}

export interface TraceJob {
  job: Job
  supplier: Supplier | null
  batch: MaterialBatch | null
  stages: StageLog[]
  failure: StageLog | null
}

export interface TraceBatch {
  batch: MaterialBatch
  supplier: Supplier
  jobs: Job[]
  summary: {
    total: number
    finished: number
    failed: number
    inProgress: number
    failureRate: number | null
  }
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface TraceSupplierBatch extends MaterialBatch {
  finishedJobs: number
  failedJobs: number
  failureRate: number | null
}

export interface TraceSupplier {
  supplier: Supplier
  batches: TraceSupplierBatch[]
  total: number
}

export interface ImportedDie {
  id: number
  refNo: string
  dieTypeId?: number | null
  dieType?: Pick<DieType, "id" | "name"> | null
  supplierId?: number | null
  supplier?: Pick<Supplier, "id" | "name"> | null
  plantId?: number | null
  plant?: Pick<Plant, "id" | "name"> | null
  rackNumber?: string | null
  receiveDate?: string | null
  quantity?: number | null
  status: string
  remarks?: string | null
}

export interface AuditLog {
  id: number
  action: string
  entity: string
  entityId?: number | null
  createdAt: string
  user?: { id: number; name: string; email: string } | null
  oldValue?: unknown
  newValue?: unknown
}
