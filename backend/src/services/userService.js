const { Op } = require("sequelize")
const bcrypt = require("bcryptjs")
const config = require("../config/env")
const { User } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")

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

async function create({ name, email, password, role }, actor) {
  const passwordHash = await bcrypt.hash(password, config.bcryptRounds)
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    role: role || "manager",
    isActive: true,
  })
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "user",
    entityId: user.id,
    newValue: { name, email, role: user.role },
  })
  return user
}

async function update(id, payload, actor) {
  const user = await User.findByPk(id)
  if (!user) throw ApiError.notFound("User not found")

  const before = { name: user.name, role: user.role, isActive: user.isActive }

  if (payload.isActive === false && user.role === "admin") {
    const admins = await User.count({ where: { role: "admin", isActive: true } })
    if (user.isActive && admins <= 1) {
      throw ApiError.unprocessable("The last active admin cannot be deactivated")
    }
  }

  const changes = {}
  if (payload.name !== undefined) changes.name = payload.name
  if (payload.role !== undefined) changes.role = payload.role
  if (payload.isActive !== undefined) changes.isActive = payload.isActive
  if (payload.password) {
    changes.passwordHash = await bcrypt.hash(payload.password, config.bcryptRounds)
  }

  await user.update(changes)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "user",
    entityId: user.id,
    oldValue: before,
    newValue: {
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      passwordReset: Boolean(payload.password),
    },
  })
  return user
}

module.exports = { list, create, update }
