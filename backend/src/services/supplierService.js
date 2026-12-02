const { Op } = require("sequelize")
const sequelize = require("../config/database")
const { Supplier, MaterialBatch, Job } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")
const batchService = require("./batchService")
const { purgeJobs } = require("./jobPurgeService")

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

async function remove(id, actor) {
  return sequelize.transaction(async (transaction) => {
    const supplier = await Supplier.findByPk(id, { transaction })
    if (!supplier) throw ApiError.notFound("Supplier not found")

    const batchIds = (
      await MaterialBatch.findAll({
        where: { supplierId: id },
        attributes: ["id"],
        transaction,
      })
    ).map((batch) => batch.id)

    const jobIds = batchIds.length
      ? (
          await Job.findAll({
            where: { materialBatchId: { [Op.in]: batchIds } },
            attributes: ["id"],
            transaction,
          })
        ).map((job) => job.id)
      : []

    await purgeJobs(jobIds, transaction)
    if (batchIds.length) {
      await MaterialBatch.destroy({ where: { id: batchIds }, transaction })
    }
    await supplier.destroy({ transaction })

    await auditService.record({
      userId: actor.id,
      action: "delete",
      entity: "supplier",
      entityId: id,
      oldValue: supplier,
      newValue: { deletedBatches: batchIds.length, deletedJobs: jobIds.length },
      transaction,
    })

    return { id: Number(id), deletedBatches: batchIds.length, deletedJobs: jobIds.length }
  })
}

module.exports = { list, create, update, batches, remove }
