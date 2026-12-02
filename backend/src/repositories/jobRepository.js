const { Op } = require("sequelize")
const {
  Job,
  MaterialBatch,
  Supplier,
  Plant,
  DieType,
  ProcessStage,
  User,
  JobStageLog,
  FailReason,
} = require("../models")

const summaryIncludes = [
  { model: DieType, as: "dieType", attributes: ["id", "name"] },
  { model: Plant, as: "plant", attributes: ["id", "name"] },
  {
    model: MaterialBatch,
    as: "batch",
    attributes: ["id", "batchNo", "materialType", "status"],
    include: [{ model: Supplier, as: "supplier", attributes: ["id", "name"] }],
  },
  { model: ProcessStage, as: "currentStage", attributes: ["id", "name", "orderNo"] },
  { model: User, as: "creator", attributes: ["id", "name"] },
]

const logIncludes = [
  {
    model: JobStageLog,
    as: "logs",
    include: [
      { model: ProcessStage, as: "stage", attributes: ["id", "name", "orderNo"] },
      { model: User, as: "performer", attributes: ["id", "name"] },
      { model: FailReason, as: "failReason", attributes: ["id", "name"] },
    ],
  },
]

function findById(id, options = {}) {
  const include = options.withLogs ? [...summaryIncludes, ...logIncludes] : summaryIncludes
  const query = { include, transaction: options.transaction }
  // Postgres rejects FOR UPDATE on the nullable side of an outer join, and the
  // summary includes are LEFT JOINs. Scope the row lock to the jobs table.
  if (options.lock && options.transaction) {
    query.lock = { level: options.transaction.LOCK.UPDATE, of: Job }
  }
  return Job.findByPk(id, query)
}

function findByJobNo(jobNo, options = {}) {
  const include = options.withLogs ? [...summaryIncludes, ...logIncludes] : summaryIncludes
  return Job.findOne({
    where: { jobNo },
    include,
    transaction: options.transaction,
    order: options.withLogs
      ? [[{ model: JobStageLog, as: "logs" }, "completedAt", "ASC"]]
      : undefined,
  })
}

async function list(filters, { limit, offset }) {
  const where = {}
  if (filters.status) where.status = filters.status
  if (filters.plantId) where.plantId = filters.plantId
  if (filters.dieTypeId) where.dieTypeId = filters.dieTypeId
  if (filters.batchId) where.materialBatchId = filters.batchId
  if (filters.search) where.jobNo = { [Op.iLike]: `%${filters.search}%` }
  if (filters.from || filters.to) {
    where.createdAt = {}
    if (filters.from) where.createdAt[Op.gte] = new Date(filters.from)
    if (filters.to) where.createdAt[Op.lte] = new Date(filters.to)
  }

  const include = summaryIncludes.map((item) => ({ ...item }))
  if (filters.supplierId) {
    const batch = include.find((item) => item.as === "batch")
    batch.required = true
    batch.where = {}
    const supplier = batch.include.find((item) => item.as === "supplier")
    supplier.where = { id: filters.supplierId }
    supplier.required = true
  }

  return Job.findAndCountAll({
    where,
    include,
    limit,
    offset,
    distinct: true,
    order: [["createdAt", "DESC"]],
  })
}

async function create(data, options = {}) {
  return Job.create(data, { transaction: options.transaction })
}

async function update(job, data, options = {}) {
  return job.update(data, { transaction: options.transaction })
}

async function countByStatus() {
  const rows = await Job.findAll({
    attributes: ["status", [Job.sequelize.fn("COUNT", Job.sequelize.col("id")), "count"]],
    group: ["status"],
    raw: true,
  })
  return rows.reduce((acc, row) => {
    acc[row.status] = Number(row.count)
    return acc
  }, {})
}

async function recentFailures(limit) {
  return Job.findAll({
    where: { status: "failed" },
    include: summaryIncludes,
    order: [["finishedAt", "DESC"]],
    limit,
  })
}

async function listByBatch(batchId, { withLogs = false } = {}) {
  return Job.findAll({
    where: { materialBatchId: batchId },
    include: withLogs ? [...summaryIncludes, ...logIncludes] : summaryIncludes,
    order: [["createdAt", "DESC"]],
  })
}

module.exports = {
  findById,
  findByJobNo,
  list,
  create,
  update,
  countByStatus,
  recentFailures,
  listByBatch,
  summaryIncludes,
}
