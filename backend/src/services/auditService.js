const { AuditLog, User } = require("../models")

function clean(value) {
  if (!value) return value
  if (typeof value.toJSON === "function") {
    const plain = { ...value.toJSON() }
    delete plain.passwordHash
    delete plain.password_hash
    return plain
  }
  return value
}

async function record({ userId, action, entity, entityId, oldValue, newValue, transaction }) {
  return AuditLog.create(
    {
      userId: userId || null,
      action,
      entity,
      entityId: entityId || null,
      oldValue: clean(oldValue) || null,
      newValue: clean(newValue) || null,
    },
    { transaction }
  )
}

async function list({ entity, entityId, userId, limit, offset }) {
  const where = {}
  if (entity) where.entity = entity
  if (entityId) where.entityId = entityId
  if (userId) where.userId = userId

  return AuditLog.findAndCountAll({
    where,
    include: [{ model: User, as: "user", attributes: ["id", "name", "email"] }],
    limit,
    offset,
    order: [["createdAt", "DESC"]],
  })
}

module.exports = { record, list }
