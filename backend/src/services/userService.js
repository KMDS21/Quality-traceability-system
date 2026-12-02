const bcrypt = require("bcryptjs")
const config = require("../config/env")
const ApiError = require("../utils/ApiError")
const userRepository = require("../repositories/userRepository")
const auditService = require("./auditService")

async function list(query) {
  return userRepository.list(query)
}

async function create({ name, email, password, role }, actor) {
  const passwordHash = await bcrypt.hash(password, config.bcryptRounds)
  const user = await userRepository.create({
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
  const user = await userRepository.findById(id)
  if (!user) throw ApiError.notFound("User not found")

  const before = { name: user.name, role: user.role, isActive: user.isActive }

  if (payload.isActive === false && user.role === "admin") {
    const admins = await userRepository.countAdmins()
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

  await userRepository.update(user, changes)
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
