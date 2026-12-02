const { Op } = require("sequelize")
const { ImportedDie } = require("../models")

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

async function findById(id, options = {}) {
  return ImportedDie.findByPk(id, { transaction: options.transaction })
}

async function create(data, options = {}) {
  return ImportedDie.create(data, { transaction: options.transaction })
}

async function update(record, data, options = {}) {
  return record.update(data, { transaction: options.transaction })
}

module.exports = { list, findById, create, update }
