const reportRepository = require("../repositories/reportRepository")
const jobRepository = require("../repositories/jobRepository")

function withRates(rows) {
  return rows.map((row) => ({
    ...row,
    failure_rate: row.failure_rate === null ? null : Number(row.failure_rate),
  }))
}

async function supplierFailure(filters) {
  return withRates(await reportRepository.supplierFailure(filters))
}

async function batchFailure(filters) {
  return withRates(await reportRepository.batchFailure(filters))
}

async function stageFailure(filters) {
  return withRates(await reportRepository.stageFailure(filters))
}

async function reasonFailure(filters) {
  return reportRepository.reasonFailure(filters)
}

async function dashboard({ recentLimit = 5 } = {}) {
  const [byStatus, waiting, recentFailures, activeBatches, importedDies] = await Promise.all([
    jobRepository.countByStatus(),
    reportRepository.jobsWaitingByStage(),
    jobRepository.recentFailures(recentLimit),
    reportRepository.activeBatchCount(),
    reportRepository.importedDieCount(),
  ])

  return {
    jobs: {
      inProgress: byStatus.in_progress || 0,
      completed: byStatus.completed || 0,
      failed: byStatus.failed || 0,
      total: (byStatus.in_progress || 0) + (byStatus.completed || 0) + (byStatus.failed || 0),
    },
    waiting,
    recentFailures,
    activeBatches,
    importedDies,
  }
}

module.exports = { supplierFailure, batchFailure, stageFailure, reasonFailure, dashboard }
