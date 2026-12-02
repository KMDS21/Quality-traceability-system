const auditRepository = require("../repositories/auditRepository")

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
  return auditRepository.create(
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

async function list(query) {
  return auditRepository.list(query)
}

module.exports = { record, list }
