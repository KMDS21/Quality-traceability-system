const sequelize = require("../config/database")
const ApiError = require("../utils/ApiError")
const stageRepository = require("../repositories/stageRepository")
const auditService = require("./auditService")

async function list({ includeInactive = false } = {}) {
  return stageRepository.list({ includeInactive })
}

async function create({ name, orderNo, isActive }, actor) {
  const nextOrder = orderNo || (await stageRepository.maxOrderNo()) + 1
  const stage = await stageRepository.create({
    name,
    orderNo: nextOrder,
    isActive: isActive !== false,
  })
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "process_stage",
    entityId: stage.id,
    newValue: stage,
  })
  return stage
}

async function update(id, payload, actor) {
  const stage = await stageRepository.findById(id)
  if (!stage) throw ApiError.notFound("Stage not found")
  const before = stage.toJSON()
  await stageRepository.update(stage, payload)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "process_stage",
    entityId: stage.id,
    oldValue: before,
    newValue: stage,
  })
  return stage
}

async function reorder(ids, actor) {
  return sequelize.transaction(async (transaction) => {
    const stages = await stageRepository.list({ includeInactive: true })
    const known = new Set(stages.map((stage) => stage.id))
    const valid =
      Array.isArray(ids) &&
      ids.length === stages.length &&
      ids.every((id) => known.has(Number(id))) &&
      new Set(ids.map(Number)).size === ids.length
    if (!valid) {
      throw ApiError.unprocessable("Reorder requires every stage id exactly once")
    }

    const running = await stageRepository.countInProgressJobs({ transaction })
    if (running > 0) {
      throw ApiError.conflict(
        "Complete or fail in-progress jobs before changing the stage order"
      )
    }

    const offset = (await stageRepository.maxOrderNo({ transaction })) + stages.length + 1
    // Move every row out of the way first so the unique order_no constraint holds.
    for (let index = 0; index < ids.length; index += 1) {
      const stage = stages.find((item) => item.id === Number(ids[index]))
      await stageRepository.update(stage, { orderNo: offset + index }, { transaction })
    }
    for (let index = 0; index < ids.length; index += 1) {
      const stage = stages.find((item) => item.id === Number(ids[index]))
      await stageRepository.update(stage, { orderNo: index + 1 }, { transaction })
    }

    await auditService.record({
      userId: actor.id,
      action: "reorder",
      entity: "process_stage",
      newValue: { order: ids.map(Number) },
      transaction,
    })

    return stageRepository.list({ includeInactive: true })
  })
}

module.exports = { list, create, update, reorder }
