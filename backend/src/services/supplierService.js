const { Op } = require("sequelize")
const { Supplier } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")
const batchService = require("./batchService")

async function list({ search, isActive, limit, offset }) {
  const where = {}
  if (search) where.name = { [Op.iLike]: `%${search}%` }
  if (typeof isActive === "boolean") where.isActive = isActive

  return Supplier.findAndCountAll({
    where,
    limit,
    offset,
    order: [["name", "ASC"]],
  })
}

async function create(payload, actor) {
  const supplier = await Supplier.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "supplier",
    entityId: supplier.id,
    newValue: supplier,
  })
  return supplier
}

async function update(id, payload, actor) {
  const supplier = await Supplier.findByPk(id)
  if (!supplier) throw ApiError.notFound("Supplier not found")
  const before = supplier.toJSON()
  await supplier.update(payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "supplier",
    entityId: supplier.id,
    oldValue: before,
    newValue: supplier,
  })
  return supplier
}

async function batches(id, query) {
  const supplier = await Supplier.findByPk(id)
  if (!supplier) throw ApiError.notFound("Supplier not found")
  const result = await batchService.list({ ...query, supplierId: id })
  return { supplier, ...result }
}

module.exports = { list, create, update, batches }
