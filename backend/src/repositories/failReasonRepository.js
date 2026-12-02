const { FailReason } = require("../models")

async function list({ includeInactive = false } = {}) {
  const where = includeInactive ? {} : { isActive: true }
  return FailReason.findAll({ where, order: [["name", "ASC"]] })
}

async function findById(id, options = {}) {
  return FailReason.findByPk(id, { transaction: options.transaction })
}

async function create(data, options = {}) {
  return FailReason.create(data, { transaction: options.transaction })
}

async function update(reason, data, options = {}) {
  return reason.update(data, { transaction: options.transaction })
}

module.exports = { list, findById, create, update }
