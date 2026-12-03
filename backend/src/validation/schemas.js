const { z } = require("zod")

const id = z.coerce.number().int().positive()
const optionalId = z.coerce.number().int().positive().optional().nullable()

const login = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1, "Password is required"),
})

const changePassword = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "Use at least 8 characters"),
})

const userCreate = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8, "Use at least 8 characters"),
  role: z.enum(["admin", "manager"]).default("manager"),
})

const userUpdate = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(["admin", "manager"]).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8, "Use at least 8 characters").optional(),
})

const supplierCreate = z.object({
  name: z.string().trim().min(2).max(160),
  notes: z.string().trim().max(2000).optional().nullable(),
  isActive: z.boolean().optional(),
})

const plantCreate = z.object({
  name: z.string().trim().min(2).max(160),
  location: z.string().trim().max(200).optional().nullable(),
  isActive: z.boolean().optional(),
})

const batchCreate = z.object({
  supplierId: id,
  materialType: z.string().trim().min(2).max(120),
  status: z.enum(["active", "quarantined", "closed"]).optional(),
  remarks: z.string().trim().max(2000).optional().nullable(),
})

const dieTypeCreate = z.object({
  name: z.string().trim().min(2).max(160),
  isActive: z.boolean().optional(),
})

const complexity = z.enum(["none", "simple", "medium", "complex"])

const plateTypeCreate = z.object({
  dieTypeId: id,
  name: z.string().trim().min(1).max(80),
  hasComplexity: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
})

const processTemplateUpsert = z.object({
  plateTypeId: id,
  complexity: complexity.default("none"),
  stages: z
    .array(
      z.object({
        stageId: id,
        plannedHours: z.coerce.number().positive().max(1000),
      })
    )
    .min(1, "Add at least one stage"),
})

const stageCreate = z.object({
  name: z.string().trim().min(2).max(160),
  orderNo: z.coerce.number().int().positive().optional(),
  workstationId: id,
  isActive: z.boolean().optional(),
})

const stageReorder = z.object({
  ids: z.array(id).min(1),
})

const failReasonCreate = z.object({
  name: z.string().trim().min(2).max(160),
  isActive: z.boolean().optional(),
})

const workstationCreate = z.object({
  name: z.string().trim().min(2).max(160),
  location: z.string().trim().max(200).optional().nullable(),
  isActive: z.boolean().optional(),
})

const referenceCreate = z.object({
  referenceNo: z.string().trim().min(1).max(80),
  notes: z.string().trim().max(2000).optional().nullable(),
})

const referenceUpdate = z.object({
  referenceNo: z.string().trim().min(1).max(80).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
})

const sectionCreate = z
  .object({
    referenceId: id.optional(),
    referenceNo: z.string().trim().min(1).max(80).optional(),
    sectionNo: z.string().trim().min(1).max(40),
    dieTypeId: id,
    plateTypeId: id,
    complexity: complexity.optional(),
    plantId: id,
    materialBatchId: id,
    rackNo: z.string().trim().max(120).optional().nullable(),
    dieCount: z.coerce.number().int().min(1).max(50).default(1),
    notes: z.string().trim().max(2000).optional().nullable(),
  })
  .refine((value) => value.referenceId || value.referenceNo, {
    message: "Choose an existing reference or enter a new reference number",
    path: ["referenceNo"],
  })

const sectionAddDies = z.object({
  count: z.coerce.number().int().min(1).max(50).default(1),
})

const sectionUpdate = z.object({
  rackNo: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
})

const jobCreate = z.object({
  jobNo: z.string().trim().min(1).max(80),
  dieTypeId: id,
  plateTypeId: id,
  complexity: complexity.optional(),
  plantId: id,
  materialBatchId: id,
  notes: z.string().trim().max(2000).optional().nullable(),
})

const jobAction = z.object({
  result: z.enum(["pass", "fail"]),
  failReasonId: optionalId,
  note: z.string().trim().max(2000).optional().nullable(),
  completedAt: z.string().trim().optional().nullable(),
  hardness: z.string().trim().max(60).optional().nullable(),
})

const jobUpdate = z.object({
  jobNo: z.string().trim().min(1).max(80).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
})

const jobStagesUpdate = z.object({
  stageIds: z.array(id).min(1),
  reason: z.string().trim().min(3, "Give a reason for the change").max(500),
})

const importedDieCreate = z.object({
  refNo: z.string().trim().min(1).max(80),
  dieTypeId: optionalId,
  supplierId: optionalId,
  plantId: optionalId,
  rackNumber: z.string().trim().max(120).optional().nullable(),
  receiveDate: z.string().trim().optional().nullable(),
  quantity: z.coerce.number().int().nonnegative().optional().nullable(),
  status: z.string().trim().max(40).optional(),
  remarks: z.string().trim().max(2000).optional().nullable(),
})

module.exports = {
  login,
  changePassword,
  userCreate,
  userUpdate,
  supplierCreate,
  plantCreate,
  batchCreate,
  dieTypeCreate,
  complexity,
  plateTypeCreate,
  processTemplateUpsert,
  stageCreate,
  stageReorder,
  failReasonCreate,
  workstationCreate,
  referenceCreate,
  referenceUpdate,
  sectionCreate,
  sectionAddDies,
  sectionUpdate,
  jobCreate,
  jobAction,
  jobUpdate,
  jobStagesUpdate,
  importedDieCreate,
}
