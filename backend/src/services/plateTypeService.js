const { Op } = require("sequelize")
const { PlateType, DieType, ProcessTemplate, Job } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")

const includes = [{ model: DieType, as: "dieType", attributes: ["id", "name"] }]

async function list({ dieTypeId, isActive } = {}) {
  const where = {}
  if (dieTypeId) where.dieTypeId = dieTypeId
  if (typeof isActive === "boolean") where.isActive = isActive

  return PlateType.findAll({
    where,
    include: includes,
    order: [
      [{ model: DieType, as: "dieType" }, "name", "ASC"],
      ["sortOrder", "ASC"],
      ["name", "ASC"],
    ],
  })
}

async function findById(id) {
  return PlateType.findByPk(id, { include: includes })
}

async function assertUnique(dieTypeId, name, excludeId) {
  const existing = await PlateType.findOne({
    where: {
      dieTypeId,
      name: { [Op.iLike]: name },
      ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
    },
  })
  if (existing) {
    throw ApiError.conflict("That die type already has a plate with this name")
  }
}

async function create(payload, actor) {
  const dieType = await DieType.findByPk(payload.dieTypeId)
  if (!dieType) throw ApiError.unprocessable("Die type does not exist")
  await assertUnique(payload.dieTypeId, payload.name)

  const data = { ...payload }
  if (data.sortOrder === undefined) {
    const highest = await PlateType.max("sortOrder", {
      where: { dieTypeId: payload.dieTypeId },
    })
    data.sortOrder = (Number(highest) || 0) + 1
  }

  const plateType = await PlateType.create(data)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "plate_type",
    entityId: plateType.id,
    newValue: plateType,
  })
  return findById(plateType.id)
}

async function update(id, payload, actor) {
  const plateType = await PlateType.findByPk(id)
  if (!plateType) throw ApiError.notFound("Plate type not found")

  const nextDieTypeId = payload.dieTypeId ?? plateType.dieTypeId
  const nextName = payload.name ?? plateType.name
  const nextHasComplexity = payload.hasComplexity ?? plateType.hasComplexity

  if (payload.dieTypeId && payload.dieTypeId !== plateType.dieTypeId) {
    const dieType = await DieType.findByPk(payload.dieTypeId)
    if (!dieType) throw ApiError.unprocessable("Die type does not exist")
    const templates = await ProcessTemplate.count({ where: { plateTypeId: id } })
    if (templates > 0) {
      throw ApiError.conflict("Move or delete this plate's process templates first")
    }
  }

  if (plateType.hasComplexity && !nextHasComplexity) {
    const variants = await ProcessTemplate.count({
      where: { plateTypeId: id, complexity: { [Op.ne]: "none" } },
    })
    if (variants > 0) {
      throw ApiError.conflict("Delete the Simple / Medium / Complex templates first")
    }
  }

  await assertUnique(nextDieTypeId, nextName, id)

  const before = plateType.toJSON()
  await plateType.update({ ...payload, dieTypeId: nextDieTypeId, name: nextName })
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "plate_type",
    entityId: plateType.id,
    oldValue: before,
    newValue: plateType,
  })
  return findById(id)
}

async function remove(id, actor) {
  const plateType = await PlateType.findByPk(id)
  if (!plateType) throw ApiError.notFound("Plate type not found")

  const [templates, jobs] = await Promise.all([
    ProcessTemplate.count({ where: { plateTypeId: id } }),
    Job.count({ where: { plateTypeId: id } }),
  ])
  if (templates > 0) {
    throw ApiError.conflict("Delete this plate's process templates first")
  }
  if (jobs > 0) {
    throw ApiError.conflict("Jobs use this plate type. Delete those jobs first.")
  }

  await plateType.destroy()
  await auditService.record({
    userId: actor.id,
    action: "delete",
    entity: "plate_type",
    entityId: id,
    oldValue: plateType,
  })
  return { id: Number(id) }
}

module.exports = { list, findById, create, update, remove }
