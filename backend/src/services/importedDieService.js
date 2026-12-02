const { Op } = require("sequelize")
const { ImportedDie } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")

async function list({ search, status, limit, offset }) {
  const where = {}
  if (search) {
    where[Op.or] = [
      { refNo: { [Op.iLike]: `%${search}%` } },
      { dieType: { [Op.iLike]: `%${search}%` } },
      { source: { [Op.iLike]: `%${search}%` } },
    ]
  }
  if (status) where.status = status

  return ImportedDie.findAndCountAll({
    where,
    limit,
    offset,
    order: [["createdAt", "DESC"]],
  })
}

async function create(payload, actor) {
  const record = await ImportedDie.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "imported_die",
    entityId: record.id,
    newValue: record,
  })
  return record
}

async function update(id, payload, actor) {
  const record = await ImportedDie.findByPk(id)
  if (!record) throw ApiError.notFound("Imported die not found")
  const before = record.toJSON()
  await record.update(payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "imported_die",
    entityId: record.id,
    oldValue: before,
    newValue: record,
  })
  return record
}

async function remove(id, actor) {
  const record = await ImportedDie.findByPk(id)
  if (!record) throw ApiError.notFound("Imported die not found")
  const before = record.toJSON()
  await record.destroy()
  await auditService.record({
    userId: actor.id,
    action: "delete",
    entity: "imported_die",
    entityId: id,
    oldValue: before,
  })
  return { id: Number(id) }
}

module.exports = { list, create, update, remove }
