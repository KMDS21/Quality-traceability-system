import { api } from "./client"
import type {
  ApiList,
  AuditLog,
  BatchFailure,
  DashboardData,
  DieType,
  FailReason,
  ImportedDie,
  Job,
  JobOptions,
  MaterialBatch,
  Plant,
  PlateType,
  ProcessStage,
  ProcessTemplate,
  ReasonFailure,
  Reference,
  Section,
  SectionReport,
  StageFailure,
  Supplier,
  SupplierFailure,
  TraceBatch,
  TraceJob,
  TraceSupplier,
  User,
  Workstation,
} from "./types"

async function unwrap<T>(request: Promise<{ data: { data: T } }>): Promise<T> {
  const response = await request
  return response.data.data
}

async function list<T>(path: string, params?: Record<string, unknown>): Promise<ApiList<T>> {
  const response = await api.get<ApiList<T>>(path, { params })
  return response.data
}

export const authApi = {
  login: (email: string, password: string) =>
    unwrap<{ token: string; user: User }>(api.post("/auth/login", { email, password })),
  me: () => unwrap<{ user: User }>(api.get("/auth/me")).then((data) => data.user),
  changePassword: (currentPassword: string, newPassword: string) =>
    unwrap<{ changed: boolean }>(api.patch("/auth/password", { currentPassword, newPassword })),
}

export const referencesApi = {
  list: () => unwrap<Reference[]>(api.get("/references")),
  create: (payload: Record<string, unknown>) =>
    unwrap<Reference>(api.post("/references", payload)),
  update: (id: number, payload: Record<string, unknown>) =>
    unwrap<Reference>(api.patch(`/references/${id}`, payload)),
  remove: (id: number) => unwrap<{ id: number }>(api.delete(`/references/${id}`)),
}

export const sectionsApi = {
  list: (params: Record<string, unknown>) => list<Section>("/sections", params),
  get: (id: number | string) => unwrap<Section>(api.get(`/sections/${id}`)),
  report: (id: number | string) =>
    unwrap<SectionReport>(api.get(`/sections/${id}/report`)),
  create: (payload: Record<string, unknown>) => unwrap<Section>(api.post("/sections", payload)),
  addDies: (id: number | string, payload: Record<string, unknown>) =>
    unwrap<Section>(api.post(`/sections/${id}/dies`, payload)),
  update: (id: number | string, payload: Record<string, unknown>) =>
    unwrap<Section>(api.patch(`/sections/${id}`, payload)),
  remove: (id: number | string) =>
    unwrap<{ id: number; deletedJobs: number }>(api.delete(`/sections/${id}`)),
}

export const jobsApi = {
  list: (params: Record<string, unknown>) => list<Job>("/jobs", params),
  get: (id: number | string) => unwrap<Job>(api.get(`/jobs/${id}`)),
  options: () => unwrap<JobOptions>(api.get("/jobs/options")),
  create: (payload: Record<string, unknown>) => unwrap<Job>(api.post("/jobs", payload)),
  act: (id: number | string, payload: Record<string, unknown>) =>
    unwrap<Job>(api.post(`/jobs/${id}/stages/current`, payload)),
  updateStages: (id: number | string, payload: Record<string, unknown>) =>
    unwrap<Job>(api.patch(`/jobs/${id}/stages`, payload)),
  update: (id: number | string, payload: Record<string, unknown>) =>
    unwrap<Job>(api.patch(`/jobs/${id}`, payload)),
}

export const traceApi = {
  job: (jobNo: string) => unwrap<TraceJob>(api.get(`/trace/job/${encodeURIComponent(jobNo)}`)),
  batch: (id: number | string, params?: Record<string, unknown>) =>
    unwrap<TraceBatch>(api.get(`/trace/batch/${id}`, { params })),
  supplier: (id: number) => unwrap<TraceSupplier>(api.get(`/trace/supplier/${id}`)),
}

export const reportsApi = {
  supplierFailure: (params: Record<string, unknown>) =>
    unwrap<SupplierFailure[]>(api.get("/reports/supplier-failure", { params })),
  batchFailure: (params: Record<string, unknown>) =>
    unwrap<BatchFailure[]>(api.get("/reports/batch-failure", { params })),
  stageFailure: (params: Record<string, unknown>) =>
    unwrap<StageFailure[]>(api.get("/reports/stage-failure", { params })),
  reasons: (params: Record<string, unknown>) =>
    unwrap<ReasonFailure[]>(api.get("/reports/reasons", { params })),
  dashboard: () => unwrap<DashboardData>(api.get("/reports/dashboard")),
}

export const resourcesApi = {
  suppliers: () => list<Supplier>("/suppliers", { limit: 100 }),
  plants: () => list<Plant>("/plants", { limit: 100 }),
  batches: () => list<MaterialBatch>("/batches", { limit: 100 }),
  plateTypes: () => unwrap<PlateType[]>(api.get("/plate-types")),
  workstations: () => list<Workstation>("/workstations", { limit: 100 }),
  dieTypes: () => list<DieType>("/die-types", { limit: 100 }),
  stages: (includeInactive = false) =>
    unwrap<ProcessStage[]>(api.get("/stages", { params: { includeInactive } })),
  failReasons: () => unwrap<FailReason[]>(api.get("/fail-reasons")),
  list: <T>(path: string, params?: Record<string, unknown>) => list<T>(path, params),
  create: <T>(path: string, payload: Record<string, unknown>) =>
    unwrap<T>(api.post(path, payload)),
  update: <T>(path: string, id: number, payload: Record<string, unknown>) =>
    unwrap<T>(api.patch(`${path}/${id}`, payload)),
  remove: (path: string, id: number | string) =>
    unwrap<{ id: number }>(api.delete(`${path}/${id}`)),
}

export const usersApi = {
  list: (params: Record<string, unknown>) => list<User>("/users", params),
  create: (payload: Record<string, unknown>) => unwrap<User>(api.post("/users", payload)),
  update: (id: number, payload: Record<string, unknown>) =>
    unwrap<User>(api.patch(`/users/${id}`, payload)),
}

export const processTemplatesApi = {
  list: (params?: Record<string, unknown>) =>
    unwrap<ProcessTemplate[]>(api.get("/process-templates", { params })),
  save: (payload: Record<string, unknown>) =>
    unwrap<ProcessTemplate>(api.put("/process-templates", payload)),
  remove: (id: number) => unwrap<{ id: number }>(api.delete(`/process-templates/${id}`)),
}

export const importedDiesApi = {
  list: (params: Record<string, unknown>) => list<ImportedDie>("/imported-dies", params),
  create: (payload: Record<string, unknown>) =>
    unwrap<ImportedDie>(api.post("/imported-dies", payload)),
  update: (id: number, payload: Record<string, unknown>) =>
    unwrap<ImportedDie>(api.patch(`/imported-dies/${id}`, payload)),
  remove: (id: number) => unwrap<{ id: number }>(api.delete(`/imported-dies/${id}`)),
}

export const auditApi = {
  list: (params: Record<string, unknown>) => list<AuditLog>("/audit-logs", params),
}
