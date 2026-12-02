const ApiError = require("../utils/ApiError")
const failReasonRepository = require("../repositories/failReasonRepository")
const auditService = require("./auditService")

async function list({ includeInactive = false } = {}) {
  return failReasonRepository.list({ includeInactive })
}

async function create(payload, actor) {
  const reason = await failReasonRepository.create(payload)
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
  const reason = await failReasonRepository.findById(id)
  if (!reason) throw ApiError.notFound("Fail reason not found")
  const before = reason.toJSON()
  await failReasonRepository.update(reason, payload)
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
