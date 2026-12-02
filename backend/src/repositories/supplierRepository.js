const { Op } = require("sequelize")
const { Supplier } = require("../models")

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

async function findById(id, options = {}) {
  return Supplier.findByPk(id, { transaction: options.transaction, lock: options.lock })
}

async function create(data, options = {}) {
  return Supplier.create(data, { transaction: options.transaction })
}

async function update(supplier, data, options = {}) {
  return supplier.update(data, { transaction: options.transaction })
}

module.exports = { list, findById, create, update }
