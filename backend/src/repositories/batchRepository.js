const { Op } = require("sequelize")
const { MaterialBatch, Supplier, Plant, Job } = require("../models")

const batchIncludes = [
  { model: Supplier, as: "supplier", attributes: ["id", "name"] },
  { model: Plant, as: "plant", attributes: ["id", "name"] },
]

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

async function create(data, options = {}) {
  return MaterialBatch.create(data, { transaction: options.transaction })
}

async function update(batch, data, options = {}) {
  return batch.update(data, { transaction: options.transaction })
}

async function countJobs(batchId, options = {}) {
  return Job.count({ where: { materialBatchId: batchId }, transaction: options.transaction })
}

async function listJobs(batchId, options = {}) {
  return Job.findAll({
    where: { materialBatchId: batchId },
    order: [["createdAt", "DESC"]],
    limit: options.limit,
    offset: options.offset,
  })
}

module.exports = {
  list,
  findById,
  findByBatchNo,
  create,
  update,
  countJobs,
  listJobs,
}
