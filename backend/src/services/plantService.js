const { Op } = require("sequelize")
const { Plant } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")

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

module.exports = { list, create, update }
