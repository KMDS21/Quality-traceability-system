const { JobStageLog, ProcessStage, User, FailReason } = require("../models")

const logIncludes = [
  { model: ProcessStage, as: "stage", attributes: ["id", "name", "orderNo"] },
  { model: User, as: "performer", attributes: ["id", "name"] },
  { model: FailReason, as: "failReason", attributes: ["id", "name"] },
]

async function create(data, options = {}) {
  return JobStageLog.create(data, { transaction: options.transaction })
}

async function listByJob(jobId, options = {}) {
  return JobStageLog.findAll({
    where: { jobId },
    include: logIncludes,
    order: [
      ["completedAt", "ASC"],
      ["attemptNo", "ASC"],
    ],
    transaction: options.transaction,
  })
}

async function maxAttempt(jobId, stageId, options = {}) {
  const result = await JobStageLog.max("attemptNo", {
    where: { jobId, stageId },
    transaction: options.transaction,
  })
  return Number.isFinite(result) ? result : 0
}

async function lastForJob(jobId, options = {}) {
  return JobStageLog.findOne({
    where: { jobId },
    include: logIncludes,
    order: [["completedAt", "DESC"]],
    transaction: options.transaction,
  })
}

module.exports = { create, listByJob, maxAttempt, lastForJob }
