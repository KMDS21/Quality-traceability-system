const { Supplier } = require("../models")
const ApiError = require("../utils/ApiError")
const jobService = require("./jobService")
const batchService = require("./batchService")
const reportService = require("./reportService")
const { failureRate } = require("../domain/jobRules")

async function byJobNo(jobNo) {
  const job = await jobService.findByJobNo(jobNo.trim(), { withLogs: true })
  if (!job) throw ApiError.notFound(`No job found with number ${jobNo}`)

  const order = new Map(
    (job.stageSequence ?? []).map((item) => [Number(item.stageId), item.orderNo])
  )
  const logs = [...job.logs].sort(
    (a, b) =>
      (order.get(Number(a.stageId)) ?? a.stage?.orderNo ?? 0) -
        (order.get(Number(b.stageId)) ?? b.stage?.orderNo ?? 0) ||
      a.attemptNo - b.attemptNo
  )
  const failure = logs.find((log) => log.result === "fail") || null

  return {
    job,
    supplier: job.batch?.supplier || null,
    batch: job.batch || null,
    stages: logs,
    failure,
  }
}

async function byBatchId(id, { page = 1, limit = 20, offset = 0 } = {}) {
  if (!id) throw ApiError.notFound("Raw material not found")
  const batch = await batchService.findById(id)
  if (!batch) throw ApiError.notFound("Raw material not found")

  const [{ jobs, total }, statusCounts] = await Promise.all([
    jobService.listByBatch(batch.id, { limit, offset }),
    jobService.countByBatchStatus(batch.id),
  ])
  const failed = statusCounts.failed || 0
  const finished = (statusCounts.completed || 0) + failed
  const inProgress = statusCounts.in_progress || 0

  return {
    batch,
    supplier: batch.supplier,
    jobs,
    summary: {
      total,
      finished,
      failed,
      inProgress,
      failureRate: failureRate(failed, finished),
    },
    meta: {
      page,
      limit,
      total,
      totalPages: limit > 0 ? Math.ceil(total / limit) : 0,
    },
  }
}

async function bySupplier(id) {
  const supplier = await Supplier.findByPk(id)
  if (!supplier) throw ApiError.notFound("Supplier not found")

  const batches = await batchService.list({ supplierId: id, limit: 100, offset: 0 })
  const batchRows = await reportService.batchFailure({})
  const byBatch = new Map(batchRows.map((row) => [row.id, row]))

  const enriched = batches.rows.map((batch) => {
    const stats = byBatch.get(batch.id) || {}
    return {
      ...batch.toJSON(),
      finishedJobs: stats.finished_jobs || 0,
      failedJobs: stats.failed_jobs || 0,
      failureRate: stats.failure_rate ?? null,
    }
  })

  return { supplier, batches: enriched, total: batches.count }
}

module.exports = { byJobNo, byBatchId, bySupplier }
