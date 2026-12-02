const ApiError = require("../utils/ApiError")
const batchRepository = require("../repositories/batchRepository")
const supplierRepository = require("../repositories/supplierRepository")
const plantRepository = require("../repositories/plantRepository")
const auditService = require("./auditService")

async function assertReferences({ supplierId, plantId }) {
  if (supplierId) {
    const supplier = await supplierRepository.findById(supplierId)
    if (!supplier) throw ApiError.unprocessable("Supplier does not exist")
  }
  if (plantId) {
    const plant = await plantRepository.findById(plantId)
    if (!plant) throw ApiError.unprocessable("Plant does not exist")
  }
}

async function list(query) {
  return batchRepository.list(query)
}

async function get(id) {
  const batch = await batchRepository.findById(id)
  if (!batch) throw ApiError.notFound("Material batch not found")
  return batch
}

async function create(payload, actor) {
  await assertReferences(payload)
  const batch = await batchRepository.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "material_batch",
    entityId: batch.id,
    newValue: batch,
  })
  return batchRepository.findById(batch.id)
}

async function update(id, payload, actor) {
  const batch = await batchRepository.findById(id)
  if (!batch) throw ApiError.notFound("Material batch not found")
  await assertReferences(payload)

  const before = batch.toJSON()
  const changesSupplier = payload.supplierId && payload.supplierId !== batch.supplierId
  const changesNumber = payload.batchNo && payload.batchNo !== batch.batchNo

  if (changesSupplier || changesNumber) {
    const jobs = await batchRepository.countJobs(id)
    if (jobs > 0) {
      throw ApiError.unprocessable(
        "The supplier and batch number cannot change once a job uses this batch"
      )
    }
  }

  await batchRepository.update(batch, payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "material_batch",
    entityId: batch.id,
    oldValue: before,
    newValue: batch,
  })
  return batchRepository.findById(id)
}

async function jobs(id, query) {
  const batch = await batchRepository.findById(id)
  if (!batch) throw ApiError.notFound("Material batch not found")
  const { rows, count } = await batchRepository.listJobs(id, query)
  return { batch, jobs: rows, total: count }
}

module.exports = { list, get, create, update, jobs }
