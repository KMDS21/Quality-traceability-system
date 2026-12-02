const ApiError = require("../utils/ApiError")
const supplierRepository = require("../repositories/supplierRepository")
const batchRepository = require("../repositories/batchRepository")
const auditService = require("./auditService")

async function list(query) {
  return supplierRepository.list(query)
}

async function create(payload, actor) {
  const supplier = await supplierRepository.create(payload)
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
  const supplier = await supplierRepository.findById(id)
  if (!supplier) throw ApiError.notFound("Supplier not found")
  const before = supplier.toJSON()
  await supplierRepository.update(supplier, payload)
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
  const supplier = await supplierRepository.findById(id)
  if (!supplier) throw ApiError.notFound("Supplier not found")
  const result = await batchRepository.list({ ...query, supplierId: id })
  return { supplier, ...result }
}

module.exports = { list, create, update, batches }
