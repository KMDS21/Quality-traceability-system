const { FailReason } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")

async function list({ includeInactive = false } = {}) {
  const where = includeInactive ? {} : { isActive: true }
  return FailReason.findAll({ where, order: [["name", "ASC"]] })
}

async function create(payload, actor) {
  const reason = await FailReason.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "fail_reason",
    entityId: reason.id,
    newValue: reason,
  })
  return reason
}

async function update(id, payload, actor) {
  const reason = await FailReason.findByPk(id)
  if (!reason) throw ApiError.notFound("Fail reason not found")
  const before = reason.toJSON()
  await reason.update(payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "fail_reason",
    entityId: reason.id,
    oldValue: before,
    newValue: reason,
  })
  return reason
}

module.exports = { list, create, update }
