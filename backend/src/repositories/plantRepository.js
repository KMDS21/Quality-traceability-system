const { Op } = require("sequelize")
const { Plant } = require("../models")

async function list({ search, isActive, limit, offset }) {
  const where = {}
  if (search) where.name = { [Op.iLike]: `%${search}%` }
  if (typeof isActive === "boolean") where.isActive = isActive

  return Plant.findAndCountAll({
    where,
    limit,
    offset,
    order: [["name", "ASC"]],
  })
}

async function findById(id, options = {}) {
  return Plant.findByPk(id, { transaction: options.transaction, lock: options.lock })
}

async function create(data, options = {}) {
  return Plant.create(data, { transaction: options.transaction })
}

async function update(plant, data, options = {}) {
  return plant.update(data, { transaction: options.transaction })
}

module.exports = { list, findById, create, update }
