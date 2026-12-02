const { Op } = require("sequelize")
const { User } = require("../models")

async function findByEmail(email) {
  return User.findOne({ where: { email: String(email).toLowerCase() } })
}

async function findById(id, options = {}) {
  return User.findByPk(id, { transaction: options.transaction })
}

async function list({ search, role, isActive, limit, offset }) {
  const where = {}
  if (search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${search}%` } },
      { email: { [Op.iLike]: `%${search}%` } },
    ]
  }
  if (role) where.role = role
  if (typeof isActive === "boolean") where.isActive = isActive

  return User.findAndCountAll({
    where,
    limit,
    offset,
    order: [["createdAt", "DESC"]],
  })
}

async function create(data, options = {}) {
  return User.create(data, { transaction: options.transaction })
}

async function update(user, data, options = {}) {
  return user.update(data, { transaction: options.transaction })
}

async function countAdmins() {
  return User.count({ where: { role: "admin", isActive: true } })
}

module.exports = { findByEmail, findById, list, create, update, countAdmins }
