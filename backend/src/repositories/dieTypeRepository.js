const { Op } = require("sequelize")
const { DieType } = require("../models")

async function list({ search, isActive, limit, offset }) {
  const where = {}
  if (search) where.name = { [Op.iLike]: `%${search}%` }
  if (typeof isActive === "boolean") where.isActive = isActive

  return DieType.findAndCountAll({
    where,
    limit,
    offset,
    order: [["name", "ASC"]],
  })
}

async function findById(id, options = {}) {
  return DieType.findByPk(id, { transaction: options.transaction })
}

async function create(data, options = {}) {
  return DieType.create(data, { transaction: options.transaction })
}

async function update(dieType, data, options = {}) {
  return dieType.update(data, { transaction: options.transaction })
}

module.exports = { list, findById, create, update }
