const { Op } = require("sequelize")
const { MaterialBatch, Supplier, Plant, Job } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")
const jobService = require("./jobService")

const batchIncludes = [
  { model: Supplier, as: "supplier", attributes: ["id", "name"] },
  { model: Plant, as: "plant", attributes: ["id", "name"] },
]

async function assertReferences({ supplierId, plantId }) {
  if (supplierId) {
    const supplier = await Supplier.findByPk(supplierId)
    if (!supplier) throw ApiError.unprocessable("Supplier does not exist")
  }
  if (plantId) {
    const plant = await Plant.findByPk(plantId)
    if (!plant) throw ApiError.unprocessable("Plant does not exist")
  }
}

async function list({ search, supplierId, plantId, status, limit, offset }) {
  const where = {}
  if (search) {
    where[Op.or] = [
      { batchNo: { [Op.iLike]: `%${search}%` } },
      { materialType: { [Op.iLike]: `%${search}%` } },
    ]
  }
  if (supplierId) where.supplierId = supplierId
  if (plantId) where.plantId = plantId
  if (status) where.status = status

  return MaterialBatch.findAndCountAll({
    where,
    include: batchIncludes,
    limit,
    offset,
    distinct: true,
    order: [["receivedDate", "DESC"], ["id", "DESC"]],
  })
}

async function findById(id, options = {}) {
  return MaterialBatch.findByPk(id, {
    include: batchIncludes,
    transaction: options.transaction,
    lock: options.lock,
  })
}

async function findByBatchNo(batchNo, options = {}) {
  return MaterialBatch.findOne({
    where: { batchNo },
    include: batchIncludes,
    transaction: options.transaction,
  })
}

async function get(id) {
  const batch = await findById(id)
  if (!batch) throw ApiError.notFound("Material batch not found")
  return batch
}

async function create(payload, actor) {
  await assertReferences(payload)
  const batch = await MaterialBatch.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "material_batch",
    entityId: batch.id,
    newValue: batch,
  })
  return get(batch.id)
}

async function update(id, payload, actor) {
  const batch = await get(id)
  await assertReferences(payload)

  const before = batch.toJSON()
  const changesSupplier = payload.supplierId && payload.supplierId !== batch.supplierId
  const changesNumber = payload.batchNo && payload.batchNo !== batch.batchNo

  if (changesSupplier || changesNumber) {
    const jobs = await Job.count({ where: { materialBatchId: id } })
    if (jobs > 0) {
      throw ApiError.unprocessable(
        "The supplier and batch number cannot change once a job uses this batch"
      )
    }
  }

  await batch.update(payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "material_batch",
    entityId: batch.id,
    oldValue: before,
    newValue: batch,
  })
  return get(id)
}

async function jobs(id, query) {
  const batch = await get(id)
  const { jobs: rows, total } = await jobService.list({ batchId: id }, query)
  return { batch, jobs: rows, total }
}

module.exports = { list, findById, findByBatchNo, get, create, update, jobs }
