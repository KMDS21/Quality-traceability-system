const { ProcessStage, Job } = require("../models")

async function list({ includeInactive = false } = {}) {
  const where = includeInactive ? {} : { isActive: true }
  return ProcessStage.findAll({ where, order: [["orderNo", "ASC"]] })
}

async function findById(id, options = {}) {
  return ProcessStage.findByPk(id, { transaction: options.transaction })
}

async function create(data, options = {}) {
  return ProcessStage.create(data, { transaction: options.transaction })
}

async function update(stage, data, options = {}) {
  return stage.update(data, { transaction: options.transaction })
}

async function maxOrderNo(options = {}) {
  const result = await ProcessStage.max("orderNo", { transaction: options.transaction })
  return Number.isFinite(result) ? result : 0
}

async function countInProgressJobs(options = {}) {
  return Job.count({
    where: { status: "in_progress" },
    transaction: options.transaction,
  })
}

async function countUsedInJobs(stageId, options = {}) {
  return Job.count({
    where: { currentStageId: stageId },
    transaction: options.transaction,
  })
}

module.exports = {
  list,
  findById,
  create,
  update,
  maxOrderNo,
  countInProgressJobs,
  countUsedInJobs,
}
