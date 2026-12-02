const { Op } = require("sequelize")
const sequelize = require("../config/database")
const { MaterialBatch, Supplier, Job } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")
const jobService = require("./jobService")
const { purgeJobs } = require("./jobPurgeService")

const batchIncludes = [{ model: Supplier, as: "supplier", attributes: ["id", "name"] }]

async function assertSupplier(supplierId) {
  if (!supplierId) return
  const supplier = await Supplier.findByPk(supplierId)
  if (!supplier) throw ApiError.unprocessable("Supplier does not exist")
}

async function assertUnique({ supplierId, materialType }, excludeId) {
  if (!supplierId || !materialType) return
  const existing = await MaterialBatch.findOne({
    where: {
      supplierId,
      materialType,
      ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
    },
  })
  if (existing) {
    throw ApiError.conflict("This supplier already supplies that raw material")
  }
}

async function list({ search, supplierId, status, limit, offset }) {
  const where = {}
  if (search) {
    where[Op.or] = [
      { materialType: { [Op.iLike]: `%${search}%` } },
      { "$supplier.name$": { [Op.iLike]: `%${search}%` } },
    ]
  }
  if (supplierId) where.supplierId = supplierId
  if (status) where.status = status

  return MaterialBatch.findAndCountAll({
    where,
    include: batchIncludes.map((entry) => ({ ...entry, required: false })),
    limit,
    offset,
    distinct: true,
    order: [["materialType", "ASC"], ["id", "ASC"]],
  })
}

async function findById(id, options = {}) {
  return MaterialBatch.findByPk(id, {
    include: batchIncludes,
    transaction: options.transaction,
    lock: options.lock,
  })
}

async function get(id) {
  const batch = await findById(id)
  if (!batch) throw ApiError.notFound("Raw material not found")
  return batch
}

async function create(payload, actor) {
  await assertSupplier(payload.supplierId)
  await assertUnique(payload)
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
  await assertSupplier(payload.supplierId)

  const before = batch.toJSON()
  const nextSupplier = payload.supplierId ?? batch.supplierId
  const nextMaterial = payload.materialType ?? batch.materialType
  const identityChanged =
    nextSupplier !== batch.supplierId || nextMaterial !== batch.materialType

  if (identityChanged) {
    const jobs = await Job.count({ where: { materialBatchId: id } })
    if (jobs > 0) {
      throw ApiError.unprocessable(
        "The supplier and raw material cannot change once a job uses this record"
      )
    }
  }

  await assertUnique({ supplierId: nextSupplier, materialType: nextMaterial }, id)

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

async function remove(id, actor) {
  return sequelize.transaction(async (transaction) => {
    const batch = await MaterialBatch.findByPk(id, { transaction })
    if (!batch) throw ApiError.notFound("Raw material not found")

    const jobIds = (
      await Job.findAll({
        where: { materialBatchId: id },
        attributes: ["id"],
        transaction,
      })
    ).map((job) => job.id)

    await purgeJobs(jobIds, transaction)
    await batch.destroy({ transaction })

    await auditService.record({
      userId: actor.id,
      action: "delete",
      entity: "material_batch",
      entityId: id,
      oldValue: batch,
      newValue: { deletedJobs: jobIds.length },
      transaction,
    })

    return { id: Number(id), deletedJobs: jobIds.length }
  })
}

module.exports = { list, findById, get, create, update, jobs, remove }
