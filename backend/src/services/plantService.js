const { Op } = require("sequelize")
const sequelize = require("../config/database")
const { Plant, Job } = require("../models")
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

    const jobIds = (
      await Job.findAll({
        where: { plantId: id },
        attributes: ["id"],
        transaction,
      })
    ).map((job) => job.id)

    await purgeJobs(jobIds, transaction)
    await plant.destroy({ transaction })

    await auditService.record({
      userId: actor.id,
      action: "delete",
      entity: "plant",
      entityId: id,
      oldValue: plant,
      newValue: { deletedJobs: jobIds.length },
      transaction,
    })

    return { id: Number(id), deletedJobs: jobIds.length }
  })
}

module.exports = { list, create, update, remove }
