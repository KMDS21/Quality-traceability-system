const ApiError = require("../utils/ApiError")
const plantRepository = require("../repositories/plantRepository")
const auditService = require("./auditService")

async function list(query) {
  return plantRepository.list(query)
}

async function create(payload, actor) {
  const plant = await plantRepository.create(payload)
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "plant",
    entityId: plant.id,
    newValue: plant,
  })
  return plant
}

async function update(id, payload, actor) {
  const plant = await plantRepository.findById(id)
  if (!plant) throw ApiError.notFound("Plant not found")
  const before = plant.toJSON()
  await plantRepository.update(plant, payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "plant",
    entityId: plant.id,
    oldValue: before,
    newValue: plant,
  })
  return plant
}

module.exports = { list, create, update }
