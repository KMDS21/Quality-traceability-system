const { Op } = require("sequelize")
const { ImportedDie, Supplier, Plant, DieType } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")

const include = [
  { model: DieType, as: "dieType", attributes: ["id", "name"] },
  { model: Supplier, as: "supplier", attributes: ["id", "name"] },
  { model: Plant, as: "plant", attributes: ["id", "name"] },
]

async function list({ search, status, from, to, limit, offset }) {
  const where = {}
  if (search) {
    where[Op.or] = [
      { refNo: { [Op.iLike]: `%${search}%` } },
      { rackNumber: { [Op.iLike]: `%${search}%` } },
      { "$dieType.name$": { [Op.iLike]: `%${search}%` } },
      { "$supplier.name$": { [Op.iLike]: `%${search}%` } },
      { "$plant.name$": { [Op.iLike]: `%${search}%` } },
    ]
  }
  if (status) where.status = status
  if (from || to) {
    where.receiveDate = {
      ...(from ? { [Op.gte]: from } : {}),
      ...(to ? { [Op.lte]: to } : {}),
    }
  }

  return ImportedDie.findAndCountAll({
    where,
    include: include.map((entry) => ({ ...entry, required: false })),
    limit,
    offset,
    order: [["createdAt", "DESC"]],
    distinct: true,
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
  return ImportedDie.findByPk(record.id, { include })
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
  return ImportedDie.findByPk(record.id, { include })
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
