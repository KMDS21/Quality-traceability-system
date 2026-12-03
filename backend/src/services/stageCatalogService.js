const sequelize = require("../config/database")
const { ProcessStage, Workstation, Job, JobStage, JobStageLog, ProcessTemplateStage } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")

async function list({ includeInactive = false } = {}) {
  const where = includeInactive ? {} : { isActive: true }
  return ProcessStage.findAll({
    where,
    order: [["orderNo", "ASC"]],
    include: [
      {
        model: Workstation,
        as: "workstation",
        attributes: ["id", "name", "location", "isActive"],
      },
    ],
  })
}

async function create({ name, orderNo, workstationId, isActive }, actor) {
  const maxOrder = await ProcessStage.max("orderNo")
  const nextOrder = orderNo || (Number.isFinite(maxOrder) ? maxOrder : 0) + 1
  const stage = await ProcessStage.create({
    name,
    orderNo: nextOrder,
    workstationId: workstationId ?? null,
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
  const stage = await ProcessStage.findByPk(id)
  if (!stage) throw ApiError.notFound("Stage not found")
  const before = stage.toJSON()
  await stage.update(payload)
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
    const stages = await ProcessStage.findAll({
      order: [["orderNo", "ASC"]],
      transaction,
    })
    const known = new Set(stages.map((stage) => stage.id))
    const valid =
      Array.isArray(ids) &&
      ids.length === stages.length &&
      ids.every((id) => known.has(Number(id))) &&
      new Set(ids.map(Number)).size === ids.length
    if (!valid) {
      throw ApiError.unprocessable("Reorder requires every stage id exactly once")
    }

    const running = await Job.count({ where: { status: "in_progress" }, transaction })
    if (running > 0) {
      throw ApiError.conflict(
        "Complete or fail in-progress jobs before changing the stage order"
      )
    }

    const maxOrder = await ProcessStage.max("orderNo", { transaction })
    const offset = (Number.isFinite(maxOrder) ? maxOrder : 0) + stages.length + 1
    // Move every row out of the way first so the unique order_no constraint holds.
    for (let index = 0; index < ids.length; index += 1) {
      const stage = stages.find((item) => item.id === Number(ids[index]))
      await stage.update({ orderNo: offset + index }, { transaction })
    }
    for (let index = 0; index < ids.length; index += 1) {
      const stage = stages.find((item) => item.id === Number(ids[index]))
      await stage.update({ orderNo: index + 1 }, { transaction })
    }

    await auditService.record({
      userId: actor.id,
      action: "reorder",
      entity: "process_stage",
      newValue: { order: ids.map(Number) },
      transaction,
    })

    return ProcessStage.findAll({ order: [["orderNo", "ASC"]], transaction })
  })
}

async function remove(id, actor) {
  return sequelize.transaction(async (transaction) => {
    const stage = await ProcessStage.findByPk(id, { transaction })
    if (!stage) throw ApiError.notFound("Stage not found")

    const active = await Job.count({
      where: { currentStageId: id, status: "in_progress" },
      transaction,
    })
    if (active > 0) {
      throw ApiError.conflict(
        "A job is currently at this stage. Finish or move that job before deleting it."
      )
    }

    const templates = await ProcessTemplateStage.count({ where: { stageId: id }, transaction })
    if (templates > 0) {
      throw ApiError.conflict(
        "This stage is used by process templates. Remove it from those templates first."
      )
    }

    // Detach the stage from every job and drop its recorded actions, otherwise
    // the foreign keys would keep it alive forever.
    await JobStageLog.destroy({ where: { stageId: id }, transaction })
    await JobStage.destroy({ where: { stageId: id }, transaction })
    await Job.update(
      { currentStageId: null, currentStageStartedAt: null },
      { where: { currentStageId: id }, transaction }
    )
    await stage.destroy({ transaction })

    await auditService.record({
      userId: actor.id,
      action: "delete",
      entity: "process_stage",
      entityId: id,
      oldValue: stage,
      transaction,
    })

    return { id: Number(id) }
  })
}

module.exports = { list, create, update, reorder, remove }
