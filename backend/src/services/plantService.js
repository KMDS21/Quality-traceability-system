const { Op } = require("sequelize")
const sequelize = require("../config/database")
const { Plant, MaterialBatch, Job } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")
const { purgeJobs } = require("./jobPurgeService")

async function list({ search, isActive, limit, offset }) {
  const where = {}
  if (search) where.name = { [Op.iLike]: `%${search}%` }
  if (typeof isActive === "boolean") where.isActive = isActive

  return Plant.findAndCountAll({
    where,
    limit,
    offset,
    order: [["name", "ASC"]],
  })
}

async function create(payload, actor) {
  const plant = await Plant.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "plant",
    entityId: plant.id,
    newValue: plant,
  })
  return plant
}

async function update(id, payload, actor) {
  const plant = await Plant.findByPk(id)
  if (!plant) throw ApiError.notFound("Plant not found")
  const before = plant.toJSON()
  await plant.update(payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "plant",
    entityId: plant.id,
    oldValue: before,
    newValue: plant,
  })
  return plant
}

async function remove(id, actor) {
  return sequelize.transaction(async (transaction) => {
    const plant = await Plant.findByPk(id, { transaction })
    if (!plant) throw ApiError.notFound("Plant not found")

    const batchIds = (
      await MaterialBatch.findAll({
        where: { plantId: id },
        attributes: ["id"],
        transaction,
      })
    ).map((batch) => batch.id)

    const jobWhere = batchIds.length
      ? { [Op.or]: [{ plantId: id }, { materialBatchId: { [Op.in]: batchIds } }] }
      : { plantId: id }
    const jobIds = (
      await Job.findAll({ where: jobWhere, attributes: ["id"], transaction })
    ).map((job) => job.id)

    await purgeJobs(jobIds, transaction)
    if (batchIds.length) {
      await MaterialBatch.destroy({ where: { id: batchIds }, transaction })
    }
    await plant.destroy({ transaction })

    await auditService.record({
      userId: actor.id,
      action: "delete",
      entity: "plant",
      entityId: id,
      oldValue: plant,
      newValue: { deletedBatches: batchIds.length, deletedJobs: jobIds.length },
      transaction,
    })

    return { id: Number(id), deletedBatches: batchIds.length, deletedJobs: jobIds.length }
  })
}

module.exports = { list, create, update, remove }
