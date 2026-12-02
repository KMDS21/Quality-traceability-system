const { Op } = require("sequelize")
const sequelize = require("../config/database")
const { DieType, Job } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")
const { purgeJobs } = require("./jobPurgeService")

async function list({ search, isActive, limit, offset }) {
  const where = {}
  if (search) where.name = { [Op.iLike]: `%${search}%` }
  if (typeof isActive === "boolean") where.isActive = isActive

  return DieType.findAndCountAll({
    where,
    limit,
    offset,
    order: [["name", "ASC"]],
  })
}

async function create(payload, actor) {
  const dieType = await DieType.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "die_type",
    entityId: dieType.id,
    newValue: dieType,
  })
  return dieType
}

async function update(id, payload, actor) {
  const dieType = await DieType.findByPk(id)
  if (!dieType) throw ApiError.notFound("Die type not found")
  const before = dieType.toJSON()
  await dieType.update(payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "die_type",
    entityId: dieType.id,
    oldValue: before,
    newValue: dieType,
  })
  return dieType
}

async function remove(id, actor) {
  return sequelize.transaction(async (transaction) => {
    const dieType = await DieType.findByPk(id, { transaction })
    if (!dieType) throw ApiError.notFound("Die type not found")

    const jobIds = (
      await Job.findAll({ where: { dieTypeId: id }, attributes: ["id"], transaction })
    ).map((job) => job.id)

    await purgeJobs(jobIds, transaction)
    await dieType.destroy({ transaction })

    await auditService.record({
      userId: actor.id,
      action: "delete",
      entity: "die_type",
      entityId: id,
      oldValue: dieType,
      newValue: { deletedJobs: jobIds.length },
      transaction,
    })

    return { id: Number(id), deletedJobs: jobIds.length }
  })
}

module.exports = { list, create, update, remove }
