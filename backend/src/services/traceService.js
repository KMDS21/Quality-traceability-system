const { Supplier } = require("../models")
const ApiError = require("../utils/ApiError")
const jobService = require("./jobService")
const batchService = require("./batchService")
const reportService = require("./reportService")
const { failureRate } = require("../domain/jobRules")

async function byJobNo(jobNo) {
  const job = await jobService.findByJobNo(jobNo.trim(), { withLogs: true })
  if (!job) throw ApiError.notFound(`No job found with number ${jobNo}`)

  const logs = [...job.logs].sort(
    (a, b) => (a.stage?.orderNo || 0) - (b.stage?.orderNo || 0) || a.attemptNo - b.attemptNo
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

async function byBatchNo(batchNo) {
  const batch = await batchService.findByBatchNo(batchNo.trim())
  if (!batch) throw ApiError.notFound(`No batch found with number ${batchNo}`)

  const jobs = await jobService.listByBatch(batch.id)
  const finished = jobs.filter((job) => ["completed", "failed"].includes(job.status))
  const failed = finished.filter((job) => job.status === "failed")

  return {
    batch,
    supplier: batch.supplier,
    jobs,
    summary: {
      total: jobs.length,
      finished: finished.length,
      failed: failed.length,
      inProgress: jobs.length - finished.length,
      failureRate: failureRate(failed.length, finished.length),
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

module.exports = { byJobNo, byBatchNo, bySupplier }
