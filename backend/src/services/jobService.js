const sequelize = require("../config/database")
const ApiError = require("../utils/ApiError")
const jobRepository = require("../repositories/jobRepository")
const batchRepository = require("../repositories/batchRepository")
const dieTypeRepository = require("../repositories/dieTypeRepository")
const plantRepository = require("../repositories/plantRepository")
const stageRepository = require("../repositories/stageRepository")
const failReasonRepository = require("../repositories/failReasonRepository")
const stageLogRepository = require("../repositories/stageLogRepository")
const auditService = require("./auditService")
const {
  nextStageAfter,
  assertStageActionAllowed,
} = require("../domain/jobRules")

async function list(filters, pagination) {
  const { rows, count } = await jobRepository.list(filters, pagination)
  return { jobs: rows, total: count }
}

async function get(id) {
  const job = await jobRepository.findById(id, { withLogs: true })
  if (!job) throw ApiError.notFound("Job not found")
  return job
}

async function create(payload, actor) {
  return sequelize.transaction(async (transaction) => {
    const batch = await batchRepository.findById(payload.materialBatchId, { transaction })
    if (!batch) throw ApiError.unprocessable("Material batch does not exist")
    if (batch.status !== "active") {
      throw ApiError.unprocessable(`Batch ${batch.batchNo} is ${batch.status}`)
    }

    const dieType = await dieTypeRepository.findById(payload.dieTypeId, { transaction })
    if (!dieType || !dieType.isActive) throw ApiError.unprocessable("Die type is not available")

    const plant = await plantRepository.findById(payload.plantId, { transaction })
    if (!plant || !plant.isActive) throw ApiError.unprocessable("Plant is not available")

    const stages = await stageRepository.list()
    if (stages.length === 0) throw ApiError.unprocessable("No process stages are configured")

    const jobNo = String(payload.jobNo).trim()
    const duplicate = await jobRepository.findByJobNo(jobNo, { transaction })
    if (duplicate) throw ApiError.conflict(`Job number ${jobNo} already exists`)

    const job = await jobRepository.create(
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

    return jobRepository.findById(job.id, { transaction, withLogs: true })
  })
}

async function actOnCurrentStage(jobId, payload, actor) {
  return sequelize.transaction(async (transaction) => {
    const job = await jobRepository.findById(jobId, { transaction, lock: true })
    if (!job) throw ApiError.notFound("Job not found")

    assertStageActionAllowed({
      status: job.status,
      result: payload.result,
      failReasonId: payload.failReasonId,
      hasCurrentStage: Boolean(job.currentStageId),
    })

    const stages = await stageRepository.list()
    const current =
      stages.find((stage) => stage.id === job.currentStageId) ||
      (await stageRepository.findById(job.currentStageId, { transaction }))
    if (!current) throw ApiError.unprocessable("Current stage no longer exists")

    let failReason = null
    if (payload.result === "fail") {
      failReason = await failReasonRepository.findById(payload.failReasonId, { transaction })
      if (!failReason || !failReason.isActive) {
        throw ApiError.unprocessable("Fail reason does not exist or is inactive")
      }
    }

    const attemptNo = (await stageLogRepository.maxAttempt(job.id, current.id, { transaction })) + 1
    const completedAt = new Date()
    const startedAt = job.currentStageStartedAt || job.createdAt || completedAt

    await stageLogRepository.create(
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
      await jobRepository.update(
        job,
        { status: "failed", finishedAt: completedAt, currentStageStartedAt: null },
        { transaction }
      )
    } else {
      nextStage = nextStageAfter(stages, current.id)
      if (nextStage) {
        await jobRepository.update(
          job,
          { currentStageId: nextStage.id, currentStageStartedAt: completedAt },
          { transaction }
        )
      } else {
        await jobRepository.update(
          job,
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

    return jobRepository.findById(job.id, { transaction, withLogs: true })
  })
}

async function update(id, payload, actor) {
  return sequelize.transaction(async (transaction) => {
    const job = await jobRepository.findById(id, { transaction, lock: true })
    if (!job) throw ApiError.notFound("Job not found")

    const before = job.toJSON()
    const changes = {}

    if (payload.notes !== undefined) changes.notes = payload.notes

    if (payload.jobNo !== undefined) {
      if (actor.role !== "admin") {
        throw ApiError.forbidden("Only an Admin can correct a job number")
      }
      const nextJobNo = String(payload.jobNo).trim()
      const duplicate = await jobRepository.findByJobNo(nextJobNo, { transaction })
      if (duplicate && duplicate.id !== job.id) {
        throw ApiError.conflict(`Job number ${nextJobNo} already exists`)
      }
      changes.jobNo = nextJobNo
    }

    if (Object.keys(changes).length === 0) return job

    await jobRepository.update(job, changes, { transaction })

    await auditService.record({
      userId: actor.id,
      action: "update",
      entity: "job",
      entityId: job.id,
      oldValue: { jobNo: before.jobNo, notes: before.notes },
      newValue: { jobNo: job.jobNo, notes: job.notes },
      transaction,
    })

    return jobRepository.findById(job.id, { transaction, withLogs: true })
  })
}

async function listForFilterOptions() {
  const [batches, dieTypes, plants, stages] = await Promise.all([
    batchRepository.list({ status: "active", limit: 100, offset: 0 }),
    dieTypeRepository.list({ isActive: true, limit: 100, offset: 0 }),
    plantRepository.list({ isActive: true, limit: 100, offset: 0 }),
    stageRepository.list(),
  ])
  return {
    batches: batches.rows,
    dieTypes: dieTypes.rows,
    plants: plants.rows,
    stages,
  }
}

module.exports = { list, get, create, actOnCurrentStage, update, listForFilterOptions }
