const { Job, JobStage, JobStageLog } = require("../models")

/**
 * Removes jobs together with their stage logs and stage sequences. Used when a
 * referenced record (a supplier, plant, die type or batch) is force-deleted, so
 * the jobs that depended on it go as well.
 */
async function purgeJobs(jobIds, transaction) {
  const ids = (jobIds ?? []).filter((id) => Number.isFinite(Number(id)))
  if (ids.length === 0) return 0

  await JobStageLog.destroy({ where: { jobId: ids }, transaction })
  await JobStage.destroy({ where: { jobId: ids }, transaction })
  return Job.destroy({ where: { id: ids }, transaction })
}

module.exports = { purgeJobs }