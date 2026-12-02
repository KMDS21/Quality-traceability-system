const ApiError = require("../utils/ApiError")

/** Orders stages by their configured position. */
function orderStages(stages) {
  return [...stages].sort((a, b) => a.orderNo - b.orderNo)
}

/** Returns the stage after `currentStageId`, or null when it is the last one. */
function nextStageAfter(stages, currentStageId) {
  const ordered = orderStages(stages)
  const index = ordered.findIndex((stage) => stage.id === Number(currentStageId))
  if (index === -1) return null
  return ordered[index + 1] || null
}

/** Returns the next row in a job's own ordered stage sequence. */
function nextInSequence(sequence, currentStageId) {
  const ordered = [...sequence].sort((a, b) => a.orderNo - b.orderNo)
  const index = ordered.findIndex((item) => Number(item.stageId) === Number(currentStageId))
  if (index === -1) return null
  return ordered[index + 1] || null
}

/** Failure rate as a percentage with one decimal, or null when there is no sample. */
function failureRate(failed, finished) {
  if (!finished) return null
  return Math.round((failed / finished) * 1000) / 10
}

/** Business rules for a Pass/Fail action, independent of HTTP and persistence. */
function assertStageActionAllowed({ status, result, failReasonId, hasCurrentStage }) {
  if (status !== "in_progress") {
    throw ApiError.conflict("This job is no longer in progress")
  }
  if (!hasCurrentStage) {
    throw ApiError.unprocessable("This job has no current stage")
  }
  if (result !== "pass" && result !== "fail") {
    throw ApiError.unprocessable("Result must be either pass or fail")
  }
  if (result === "fail" && !failReasonId) {
    throw ApiError.unprocessable("A fail reason is required when the result is fail")
  }
}

module.exports = { orderStages, nextStageAfter, nextInSequence, failureRate, assertStageActionAllowed }
