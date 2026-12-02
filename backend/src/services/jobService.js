const { Op } = require("sequelize")
const sequelize = require("../config/database")
const {
  Job,
  MaterialBatch,
  Supplier,
  Plant,
  DieType,
  Workstation,
  ProcessStage,
  User,
  JobStageLog,
  FailReason,
} = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")
const { nextStageAfter, assertStageActionAllowed } = require("../domain/jobRules")

const summaryIncludes = [
  { model: DieType, as: "dieType", attributes: ["id", "name"] },
  { model: Plant, as: "plant", attributes: ["id", "name"] },
  {
    model: MaterialBatch,
    as: "batch",
    attributes: ["id", "batchNo", "materialType", "status"],
    include: [{ model: Supplier, as: "supplier", attributes: ["id", "name"] }],
  },
  {
    model: ProcessStage,
    as: "currentStage",
    attributes: ["id", "name", "orderNo"],
    include: [{ model: Workstation, as: "workstation", attributes: ["id", "name", "location"] }],
  },
  { model: User, as: "creator", attributes: ["id", "name"] },
]

const logIncludes = [
  {
    model: JobStageLog,
    as: "logs",
    include: [
      { model: ProcessStage, as: "stage", attributes: ["id", "name", "orderNo"], include: [{ model: Workstation, as: "workstation", attributes: ["id", "name", "location"] }] },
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

  const { rows, count } = await Job.findAndCountAll({
    where,
    include,
    limit,
    offset,
    distinct: true,
    order: [["createdAt", "DESC"]],
  })
  return { jobs: rows, total: count }
}

async function listByBatch(batchId, { withLogs = false, limit, offset } = {}) {
  const { rows, count } = await Job.findAndCountAll({
    where: { materialBatchId: batchId },
    include: withLogs ? [...summaryIncludes, ...logIncludes] : summaryIncludes,
    order: [["createdAt", "DESC"]],
    limit,
    offset,
    distinct: true,
  })
  return { jobs: rows, total: count }
}

async function countByBatchStatus(batchId) {
  const rows = await Job.findAll({
    where: { materialBatchId: batchId },
    attributes: ["status", [Job.sequelize.fn("COUNT", Job.sequelize.col("id")), "count"]],
    group: ["status"],
    raw: true,
  })
  return rows.reduce((acc, row) => {
    acc[row.status] = Number(row.count)
    return acc
  }, {})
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

async function get(id) {
  const job = await findById(id, { withLogs: true })
  if (!job) throw ApiError.notFound("Job not found")
  return job
}

async function create(payload, actor) {
  return sequelize.transaction(async (transaction) => {
    const batch = await MaterialBatch.findByPk(payload.materialBatchId, { transaction })
    if (!batch) throw ApiError.unprocessable("Material batch does not exist")
    if (batch.status !== "active") {
      throw ApiError.unprocessable(`Batch ${batch.batchNo} is ${batch.status}`)
    }

    const dieType = await DieType.findByPk(payload.dieTypeId, { transaction })
    if (!dieType || !dieType.isActive) throw ApiError.unprocessable("Die type is not available")

    const plant = await Plant.findByPk(payload.plantId, { transaction })
    if (!plant || !plant.isActive) throw ApiError.unprocessable("Plant is not available")

    const stages = await ProcessStage.findAll({
      where: { isActive: true },
      order: [["orderNo", "ASC"]],
      transaction,
    })
    if (stages.length === 0) throw ApiError.unprocessable("No process stages are configured")

    const jobNo = String(payload.jobNo).trim()
    const duplicate = await Job.findOne({ where: { jobNo }, transaction })
    if (duplicate) throw ApiError.conflict(`Job number ${jobNo} already exists`)

    const job = await Job.create(
      {
        jobNo,
        dieTypeId: payload.dieTypeId,
        plantId: payload.plantId,
        materialBatchId: payload.materialBatchId,
        currentStageId: stages[0].id,
        currentStageStartedAt: new Date(),
        status: "in_progress",
        notes: payload.notes || null,
        createdBy: actor.id,
      },
      { transaction }
    )

    await auditService.record({
      userId: actor.id,
      action: "create",
      entity: "job",
      entityId: job.id,
      newValue: {
        jobNo: job.jobNo,
        materialBatchId: job.materialBatchId,
        dieTypeId: job.dieTypeId,
        plantId: job.plantId,
      },
      transaction,
    })

    return findById(job.id, { transaction, withLogs: true })
  })
}

async function actOnCurrentStage(jobId, payload, actor) {
  return sequelize.transaction(async (transaction) => {
    const job = await findById(jobId, { transaction, lock: true })
    if (!job) throw ApiError.notFound("Job not found")

    assertStageActionAllowed({
      status: job.status,
      result: payload.result,
      failReasonId: payload.failReasonId,
      hasCurrentStage: Boolean(job.currentStageId),
    })

    const stages = await ProcessStage.findAll({
      where: { isActive: true },
      order: [["orderNo", "ASC"]],
      transaction,
    })
    const current =
      stages.find((stage) => stage.id === job.currentStageId) ||
      (await ProcessStage.findByPk(job.currentStageId, { transaction }))
    if (!current) throw ApiError.unprocessable("Current stage no longer exists")

    let failReason = null
    if (payload.result === "fail") {
      failReason = await FailReason.findByPk(payload.failReasonId, { transaction })
      if (!failReason || !failReason.isActive) {
        throw ApiError.unprocessable("Fail reason does not exist or is inactive")
      }
    }

    const maxAttempt = await JobStageLog.max("attemptNo", {
      where: { jobId: job.id, stageId: current.id },
      transaction,
    })
    const attemptNo = (Number.isFinite(maxAttempt) ? maxAttempt : 0) + 1
    const completedAt = new Date()
    const startedAt = job.currentStageStartedAt || job.createdAt || completedAt

    await JobStageLog.create(
      {
        jobId: job.id,
        stageId: current.id,
        performedBy: actor.id,
        failReasonId: payload.result === "fail" ? failReason.id : null,
        result: payload.result,
        failNote: payload.note || null,
        attemptNo,
        startedAt,
        completedAt,
      },
      { transaction }
    )

    const before = { status: job.status, currentStageId: job.currentStageId }
    let nextStage = null

    if (payload.result === "fail") {
      await job.update(
        { status: "failed", finishedAt: completedAt, currentStageStartedAt: null },
        { transaction }
      )
    } else {
      nextStage = nextStageAfter(stages, current.id)
      if (nextStage) {
        await job.update(
          { currentStageId: nextStage.id, currentStageStartedAt: completedAt },
          { transaction }
        )
      } else {
        await job.update(
          { status: "completed", finishedAt: completedAt, currentStageStartedAt: null },
          { transaction }
        )
      }
    }

    await auditService.record({
      userId: actor.id,
      action: "stage_action",
      entity: "job",
      entityId: job.id,
      oldValue: before,
      newValue: {
        result: payload.result,
        stageId: current.id,
        stageName: current.name,
        failReasonId: failReason ? failReason.id : null,
        note: payload.note || null,
        status: payload.result === "fail" ? "failed" : nextStage ? "in_progress" : "completed",
      },
      transaction,
    })

    return findById(job.id, { transaction, withLogs: true })
  })
}

async function update(id, payload, actor) {
  return sequelize.transaction(async (transaction) => {
    const job = await findById(id, { transaction, lock: true })
    if (!job) throw ApiError.notFound("Job not found")

    const before = job.toJSON()
    const changes = {}

    if (payload.notes !== undefined) changes.notes = payload.notes

    if (payload.jobNo !== undefined) {
      if (actor.role !== "admin") {
        throw ApiError.forbidden("Only an Admin can correct a job number")
      }
      const nextJobNo = String(payload.jobNo).trim()
      const duplicate = await Job.findOne({ where: { jobNo: nextJobNo }, transaction })
      if (duplicate && duplicate.id !== job.id) {
        throw ApiError.conflict(`Job number ${nextJobNo} already exists`)
      }
      changes.jobNo = nextJobNo
    }

    if (Object.keys(changes).length === 0) return job

    await job.update(changes, { transaction })

    await auditService.record({
      userId: actor.id,
      action: "update",
      entity: "job",
      entityId: job.id,
      oldValue: { jobNo: before.jobNo, notes: before.notes },
      newValue: { jobNo: job.jobNo, notes: job.notes },
      transaction,
    })

    return findById(job.id, { transaction, withLogs: true })
  })
}

async function listForFilterOptions() {
  const [batches, dieTypes, plants, stages] = await Promise.all([
    MaterialBatch.findAll({
      where: { status: "active" },
      include: [
        { model: Supplier, as: "supplier", attributes: ["id", "name"] },
        { model: Plant, as: "plant", attributes: ["id", "name"] },
      ],
      order: [["receivedDate", "DESC"], ["id", "DESC"]],
      limit: 100,
    }),
    DieType.findAll({ where: { isActive: true }, order: [["name", "ASC"]], limit: 100 }),
    Plant.findAll({ where: { isActive: true }, order: [["name", "ASC"]], limit: 100 }),
    ProcessStage.findAll({ where: { isActive: true }, order: [["orderNo", "ASC"]] }),
  ])
  return { batches, dieTypes, plants, stages }
}

module.exports = {
  list,
  listByBatch,
  countByStatus,
  countByBatchStatus,
  recentFailures,
  findById,
  findByJobNo,
  get,
  create,
  actOnCurrentStage,
  update,
  listForFilterOptions,
}
