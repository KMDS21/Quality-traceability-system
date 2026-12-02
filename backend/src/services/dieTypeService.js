const ApiError = require("../utils/ApiError")
const dieTypeRepository = require("../repositories/dieTypeRepository")
const auditService = require("./auditService")

async function list(query) {
  return dieTypeRepository.list(query)
}

async function create(payload, actor) {
  const dieType = await dieTypeRepository.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "die_type",
    entityId: dieType.id,
    newValue: dieType,
  })
  return dieType
}

async function update(id, payload, actor) {
  const dieType = await dieTypeRepository.findById(id)
  if (!dieType) throw ApiError.notFound("Die type not found")
  const before = dieType.toJSON()
  await dieTypeRepository.update(dieType, payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "die_type",
    entityId: dieType.id,
    oldValue: before,
    newValue: dieType,
  })
  return dieType
}

module.exports = { list, create, update }
