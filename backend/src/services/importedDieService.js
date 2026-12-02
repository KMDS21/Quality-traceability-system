const ApiError = require("../utils/ApiError")
const importedDieRepository = require("../repositories/importedDieRepository")
const auditService = require("./auditService")

async function list(query) {
  return importedDieRepository.list(query)
}

async function create(payload, actor) {
  const record = await importedDieRepository.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "imported_die",
    entityId: record.id,
    newValue: record,
  })
  return record
}

async function update(id, payload, actor) {
  const record = await importedDieRepository.findById(id)
  if (!record) throw ApiError.notFound("Imported die not found")
  const before = record.toJSON()
  await importedDieRepository.update(record, payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "imported_die",
    entityId: record.id,
    oldValue: before,
    newValue: record,
  })
  return record
}

module.exports = { list, create, update }
