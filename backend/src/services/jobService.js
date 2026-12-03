const { Op } = require("sequelize")
const sequelize = require("../config/database")
const {
  Job,
  MaterialBatch,
  Supplier,
  Plant,
  DieType,
  PlateType,
  ProcessTemplate,
  ProcessTemplateStage,
  Workstation,
  ProcessStage,
  User,
  JobStage,
  JobStageLog,
  FailReason,
  Reference,
  Section,
} = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")
const processTemplateService = require("./processTemplateService")
const { nextInSequence, assertStageActionAllowed } = require("../domain/jobRules")

const summaryIncludes = [
  { model: DieType, as: "dieType", attributes: ["id", "name"] },
  {
    model: PlateType,
    as: "plateType",
    attributes: ["id", "name", "dieTypeId", "hasComplexity"],
  },
  { model: Plant, as: "plant", attributes: ["id", "name", "location"] },
  {
    model: MaterialBatch,
    as: "batch",
    attributes: ["id", "materialType", "status"],
    include: [{ model: Supplier, as: "supplier", attributes: ["id", "name"] }],
  },
  {
    model: ProcessStage,
    as: "currentStage",
    attributes: ["id", "name", "orderNo"],
    include: [{ model: Workstation, as: "workstation", attributes: ["id", "name", "location"] }],
  },
  {
    model: Section,
    as: "section",
    attributes: ["id", "referenceId", "sectionNo", "rackNo"],
    include: [{ model: Reference, as: "reference", attributes: ["id", "referenceNo"] }],
  },
  { model: User, as: "creator", attributes: ["id", "name"] },
]

const sequenceIncludes = [
  {
    model: JobStage,
    as: "stageSequence",
    include: [
      {
        model: ProcessStage,
        as: "stage",
        attributes: ["id", "name", "orderNo", "isActive"],
        include: [
          { model: Workstation, as: "workstation", attributes: ["id", "name", "location"] },
        ],
      },
    ],
  },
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

function sortStageSequence(job) {
  if (job?.stageSequence) {
    job.stageSequence.sort((a, b) => a.orderNo - b.orderNo)
  }
  return job
}

function findById(id, options = {}) {
  const include = [...summaryIncludes, ...sequenceIncludes]
  if (options.withLogs) include.push(...logIncludes)
  const query = { include, transaction: options.transaction }
  // Postgres rejects FOR UPDATE on the nullable side of an outer join, and the
  // summary includes are LEFT JOINs. Scope the row lock to the jobs table.
  if (options.lock && options.transaction) {
    query.lock = { level: options.transaction.LOCK.UPDATE, of: Job }
  }
  return Job.findByPk(id, query).then(sortStageSequence)
}

function findByJobNo(jobNo, options = {}) {
  const include = [...summaryIncludes, ...sequenceIncludes]
  if (options.withLogs) include.push(...logIncludes)
  return Job.findOne({
    where: { jobNo },
    include,
    transaction: options.transaction,
    order: options.withLogs
      ? [[{ model: JobStageLog, as: "logs" }, "completedAt", "ASC"]]
      : undefined,
  }).then(sortStageSequence)
}

async function list(filters, { limit, offset }) {
  const where = {}
  if (filters.status) where.status = filters.status
  if (filters.plantId) where.plantId = filters.plantId
  if (filters.dieTypeId) where.dieTypeId = filters.dieTypeId
  if (filters.batchId) where.materialBatchId = filters.batchId
  if (filters.sectionId) where.sectionId = filters.sectionId
  if (filters.search) {
    const term = `%${filters.search}%`
    where[Op.or] = [
      { jobNo: { [Op.iLike]: term } },
      { "$section.section_no$": { [Op.iLike]: term } },
      { "$section.reference.reference_no$": { [Op.iLike]: term } },
      { "$section.rack_no$": { [Op.iLike]: term } },
    ]
  }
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
    subQuery: false,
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

/**
 * Loads every die of one or more sections with its stage sequence and, when
 * requested, its logged actions. Used by the section report so it stays at a
 * constant number of queries instead of one pair per die.
 */
async function listBySectionIds(sectionIds, { withLogs = false } = {}) {
  if (!sectionIds.length) return []
  const include = [...summaryIncludes, ...sequenceIncludes]
  if (withLogs) include.push(...logIncludes)
  const rows = await Job.findAll({
    where: { sectionId: sectionIds },
    include,
    order: [
      ["dieNo", "ASC"],
      ...(withLogs
        ? [[{ model: JobStageLog, as: "logs" }, "completedAt", "ASC"]]
        : []),
    ],
  })
  return rows.map(sortStageSequence)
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

/**
 * Validates the shared setup of a die (raw material, die type, plate,
 * complexity, plant and process template) and returns everything a job needs.
 * Used both by the single-job endpoint and by section creation.
 */
async function resolveSetup(payload, transaction) {
  const batch = await MaterialBatch.findByPk(payload.materialBatchId, { transaction })
  if (!batch) throw ApiError.unprocessable("Raw material does not exist")
  if (batch.status !== "active") {
    throw ApiError.unprocessable(`Material ${batch.materialType} is ${batch.status}`)
  }

  const dieType = await DieType.findByPk(payload.dieTypeId, { transaction })
  if (!dieType || !dieType.isActive) throw ApiError.unprocessable("Die type is not available")

  const plateType = await PlateType.findByPk(payload.plateTypeId, { transaction })
  if (!plateType || !plateType.isActive) {
    throw ApiError.unprocessable("Plate type is not available")
  }
  if (Number(plateType.dieTypeId) !== Number(dieType.id)) {
    throw ApiError.unprocessable(
      `Plate type ${plateType.name} does not belong to ${dieType.name}`
    )
  }

  const complexity = plateType.hasComplexity ? payload.complexity ?? "none" : "none"
  if (plateType.hasComplexity && complexity === "none") {
    throw ApiError.unprocessable(`Choose Simple, Medium or Complex for ${plateType.name}`)
  }
  if (!plateType.hasComplexity && complexity !== "none") {
    throw ApiError.unprocessable(`${plateType.name} has a single process; complexity must be none`)
  }

  const plant = await Plant.findByPk(payload.plantId, { transaction })
  if (!plant || !plant.isActive) throw ApiError.unprocessable("Plant is not available")

  const template = await ProcessTemplate.findOne({
    where: { plateTypeId: plateType.id, complexity, isActive: true },
    include: [
      {
        model: ProcessTemplateStage,
        as: "stages",
        include: [{ model: ProcessStage, as: "stage" }],
      },
    ],
    transaction,
  })
  if (!template || template.stages.length === 0) {
    const label = [dieType.name, plateType.name, complexity !== "none" ? complexity : null]
      .filter(Boolean)
      .join(" / ")
    throw ApiError.unprocessable(
      `No process template is configured for ${label}. Set it up in Admin -> Process templates.`
    )
  }

  const templateStages = [...template.stages].sort((a, b) => a.orderNo - b.orderNo)
  const inactive = templateStages.find((row) => !row.stage?.isActive)
  if (inactive) {
    throw ApiError.unprocessable(
      `Stage ${inactive.stage?.name ?? inactive.stageId} in this template is inactive`
    )
  }
  if (templateStages.length === 0) throw ApiError.unprocessable("No process stages are configured")

  return { batch, dieType, plateType, complexity, plant, template, templateStages }
}

/** Creates one die job from an already-resolved setup, with its stage snapshot. */
async function insertJob(setup, { jobNo, sectionId = null, dieNo = null, notes = null }, actor, transaction) {
  const cleanJobNo = String(jobNo).trim()
  const duplicate = await Job.findOne({ where: { jobNo: cleanJobNo }, transaction })
  if (duplicate) throw ApiError.conflict(`Job number ${cleanJobNo} already exists`)

  const { batch, dieType, plateType, complexity, plant, template, templateStages } = setup

  const job = await Job.create(
    {
      jobNo: cleanJobNo,
      sectionId,
      dieNo,
      dieTypeId: dieType.id,
      plateTypeId: plateType.id,
      complexity,
      templateId: template.id,
      plantId: plant.id,
      materialBatchId: batch.id,
      currentStageId: templateStages[0].stageId,
      currentStageStartedAt: new Date(),
      status: "in_progress",
      notes: notes || null,
      createdBy: actor.id,
    },
    { transaction }
  )

  await JobStage.bulkCreate(
    templateStages.map((row, index) => ({
      jobId: job.id,
      stageId: row.stageId,
      orderNo: index + 1,
      plannedHours: row.plannedHours,
    })),
    { transaction }
  )

  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "job",
    entityId: job.id,
    newValue: {
      jobNo: job.jobNo,
      sectionId: job.sectionId,
      dieNo: job.dieNo,
      materialBatchId: job.materialBatchId,
      dieTypeId: job.dieTypeId,
      plateTypeId: job.plateTypeId,
      complexity: job.complexity,
      templateId: job.templateId,
      plantId: job.plantId,
      stageIds: templateStages.map((row) => Number(row.stageId)),
    },
    transaction,
  })

  return job
}

async function create(payload, actor) {
  return sequelize.transaction(async (transaction) => {
    const setup = await resolveSetup(payload, transaction)
    const job = await insertJob(
      setup,
      { jobNo: payload.jobNo, notes: payload.notes },
      actor,
      transaction
    )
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

    const sequence = job.stageSequence || []
    const currentEntry = sequence.find(
      (item) => Number(item.stageId) === Number(job.currentStageId)
    )
    if (!currentEntry || !currentEntry.stage) {
      throw ApiError.unprocessable("Current stage is not part of this job's sequence")
    }
    const current = currentEntry.stage

    let failReason = null
    if (payload.result === "fail") {
      failReason = await FailReason.findByPk(payload.failReasonId, { transaction })
      if (!failReason || !failReason.isActive) {
        throw ApiError.unprocessable("Fail reason does not exist or is inactive")
      }
    }

    // The final pass finishes the job, so the measured hardness is mandatory.
    const nextEntry = payload.result === "pass" ? nextInSequence(sequence, current.id) : null
    const finishing = payload.result === "pass" && !nextEntry
    const hardness = payload.hardness?.trim() || null
    if (finishing && !hardness) {
      throw ApiError.unprocessable("Enter the final hardness before finishing the job")
    }

    const maxAttempt = await JobStageLog.max("attemptNo", {
      where: { jobId: job.id, stageId: current.id },
      transaction,
    })
    const attemptNo = (Number.isFinite(maxAttempt) ? maxAttempt : 0) + 1
    const completedAt = payload.completedAt ? new Date(payload.completedAt) : new Date()
    if (Number.isNaN(completedAt.getTime())) {
      throw ApiError.unprocessable("Finish time is not a valid date")
    }
    const startedAt = job.currentStageStartedAt || job.createdAt || completedAt
    if (completedAt.getTime() < new Date(startedAt).getTime()) {
      throw ApiError.unprocessable("Finish time cannot be before the stage started")
    }
    if (completedAt.getTime() > Date.now() + 5 * 60 * 1000) {
      throw ApiError.unprocessable("Finish time cannot be in the future")
    }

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

    if (payload.result === "fail") {
      await job.update(
        { status: "failed", finishedAt: completedAt, currentStageStartedAt: null },
        { transaction }
      )
    } else if (nextEntry) {
      await job.update(
        { currentStageId: nextEntry.stageId, currentStageStartedAt: completedAt },
        { transaction }
      )
    } else {
      await job.update(
        {
          status: "completed",
          finishedAt: completedAt,
          currentStageStartedAt: null,
          hardness,
        },
        { transaction }
      )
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
        hardness: finishing ? hardness : undefined,
        status: payload.result === "fail" ? "failed" : nextEntry ? "in_progress" : "completed",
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
  const [batches, plateTypes, plants, stages, templates] = await Promise.all([
    MaterialBatch.findAll({
      where: { status: "active" },
      include: [{ model: Supplier, as: "supplier", attributes: ["id", "name"] }],
      order: [["materialType", "ASC"], ["id", "ASC"]],
      limit: 100,
    }),
    PlateType.findAll({
      where: { isActive: true },
      order: [["sortOrder", "ASC"], ["name", "ASC"]],
    }),
    Plant.findAll({ where: { isActive: true }, order: [["name", "ASC"]], limit: 100 }),
    ProcessStage.findAll({
      where: { isActive: true },
      order: [["orderNo", "ASC"]],
      include: [
        { model: Workstation, as: "workstation", attributes: ["id", "name", "location"] },
      ],
    }),
    processTemplateService.listForOptions(),
  ])

  // Only die types that actually have plates can be used for production jobs.
  const dieTypeIds = [...new Set(plateTypes.map((plate) => Number(plate.dieTypeId)))]
  const dieTypes = dieTypeIds.length
    ? await DieType.findAll({
        where: { id: { [Op.in]: dieTypeIds }, isActive: true },
        order: [["name", "ASC"]],
      })
    : []

  return { batches, dieTypes, plants, plateTypes, templates, stages }
}

async function updateStageSequence(jobId, payload, actor) {
  return sequelize.transaction(async (transaction) => {
    const job = await findById(jobId, { transaction, lock: true, withLogs: true })
    if (!job) throw ApiError.notFound("Job not found")
    if (job.status !== "in_progress") {
      throw ApiError.conflict("Only in-progress jobs can have their stage sequence changed")
    }
    if (job.templateId) {
      throw ApiError.conflict(
        "This job follows a fixed process template; its stages cannot be changed"
      )
    }

    const sequence = [...(job.stageSequence ?? [])].sort((a, b) => a.orderNo - b.orderNo)
    const currentIndex = sequence.findIndex(
      (row) => Number(row.stageId) === Number(job.currentStageId)
    )
    if (currentIndex === -1) throw ApiError.unprocessable("This job has no current stage")

    // Everything up to and including the current stage is history: it must stay
    // exactly where it is. Only the stages still ahead may be changed.
    const locked = sequence.slice(0, currentIndex + 1).map((row) => Number(row.stageId))
    const requested = payload.stageIds.map(Number)
    const keepsLockedPrefix =
      requested.length >= locked.length &&
      locked.every((stageId, index) => requested[index] === stageId)
    if (!keepsLockedPrefix) {
      throw ApiError.unprocessable("Completed stages and the current stage cannot be changed")
    }

    const tail = requested.slice(locked.length)
    if (new Set(tail).size !== tail.length) {
      throw ApiError.unprocessable("Each stage can appear only once in a job")
    }
    if (tail.some((stageId) => locked.includes(stageId))) {
      throw ApiError.unprocessable("A stage cannot be repeated in the sequence")
    }
    if (tail.length > 0) {
      const found = await ProcessStage.findAll({ where: { id: tail }, transaction })
      if (found.length !== tail.length) {
        throw ApiError.unprocessable("One or more selected stages do not exist")
      }
      const inactive = found.find((stage) => !stage.isActive)
      if (inactive) throw ApiError.unprocessable(`Stage ${inactive.name} is inactive`)
    }

    const before = sequence.map((row) => Number(row.stageId))
    await JobStage.destroy({ where: { jobId: job.id }, transaction })
    await JobStage.bulkCreate(
      requested.map((stageId, index) => ({
        jobId: job.id,
        stageId,
        orderNo: index + 1,
      })),
      { transaction }
    )

    await auditService.record({
      userId: actor.id,
      action: "stage_sequence_update",
      entity: "job",
      entityId: job.id,
      oldValue: { stageIds: before },
      newValue: { stageIds: requested, reason: payload.reason },
      transaction,
    })

    return findById(job.id, { transaction, withLogs: true })
  })
}

module.exports = {
  list,
  listByBatch,
  listBySectionIds,
  countByStatus,
  countByBatchStatus,
  recentFailures,
  findById,
  findByJobNo,
  get,
  create,
  resolveSetup,
  insertJob,
  actOnCurrentStage,
  update,
  updateStageSequence,
  listForFilterOptions,
}
