const { Op } = require("sequelize")
const { Workstation } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")

async function list({ search, isActive, limit, offset }) {
  const where = {}
  if (search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${search}%` } },
      { location: { [Op.iLike]: `%${search}%` } },
    ]
  }
  if (typeof isActive === "boolean") where.isActive = isActive

  return Workstation.findAndCountAll({
    where,
    limit,
    offset,
    order: [["name", "ASC"]],
  })
}

async function create(payload, actor) {
  const workstation = await Workstation.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "workstation",
    entityId: workstation.id,
    newValue: workstation,
  })
  return workstation
}

async function update(id, payload, actor) {
  const workstation = await Workstation.findByPk(id)
  if (!workstation) throw ApiError.notFound("Workstation not found")
  const before = workstation.toJSON()
  await workstation.update(payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "workstation",
    entityId: workstation.id,
    oldValue: before,
    newValue: workstation,
  })
  return workstation
}

async function remove(id, actor) {
  const workstation = await Workstation.findByPk(id)
  if (!workstation) throw ApiError.notFound("Workstation not found")
  const before = workstation.toJSON()
  await workstation.destroy()
  await auditService.record({
    userId: actor.id,
    action: "delete",
    entity: "workstation",
    entityId: id,
    oldValue: before,
  })
  return { id: Number(id) }
}

module.exports = { list, create, update, remove }