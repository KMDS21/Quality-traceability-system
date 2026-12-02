const { AuditLog, User } = require("../models")

async function create(data, options = {}) {
  return AuditLog.create(data, { transaction: options.transaction })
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

module.exports = { create, list }
