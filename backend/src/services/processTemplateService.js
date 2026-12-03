const sequelize = require("../config/database")
const {
  PlateType,
  DieType,
  ProcessTemplate,
  ProcessTemplateStage,
  ProcessStage,
  Workstation,
} = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")

const stageIncludes = [
  {
    model: ProcessTemplateStage,
    as: "stages",
    include: [
      {
        model: ProcessStage,
        as: "stage",
        attributes: ["id", "name", "orderNo", "isActive"],
        include: [
          { model: Workstation, as: "workstation", attributes: ["id", "name", "location"] },
        ],
      },
    ],
  },
]

const plateInclude = {
  model: PlateType,
  as: "plateType",
  attributes: ["id", "dieTypeId", "name", "hasComplexity", "isActive"],
  include: [{ model: DieType, as: "dieType", attributes: ["id", "name"] }],
}

function sortStages(template) {
  if (template?.stages) {
    template.stages.sort((a, b) => a.orderNo - b.orderNo)
  }
  return template
}

async function list({ plateTypeId, complexity, isActive } = {}) {
  const where = {}
  if (plateTypeId) where.plateTypeId = plateTypeId
  if (complexity) where.complexity = complexity
  if (typeof isActive === "boolean") where.isActive = isActive

  const rows = await ProcessTemplate.findAll({
    where,
    include: [plateInclude, ...stageIncludes],
    order: [
      ["plateTypeId", "ASC"],
      ["complexity", "ASC"],
      [{ model: ProcessTemplateStage, as: "stages" }, "orderNo", "ASC"],
    ],
  })
  return rows.map(sortStages)
}

async function get(id) {
  const template = await ProcessTemplate.findByPk(id, {
    include: [plateInclude, ...stageIncludes],
  })
  if (!template) throw ApiError.notFound("Process template not found")
  return sortStages(template)
}

function assertComplexity(plateType, complexity) {
  if (plateType.hasComplexity && complexity === "none") {
    throw ApiError.unprocessable(`Choose Simple, Medium or Complex for ${plateType.name}`)
  }
  if (!plateType.hasComplexity && complexity !== "none") {
    throw ApiError.unprocessable(`${plateType.name} has a single process; choose "none"`)
  }
}

async function save({ plateTypeId, complexity = "none", stages }, actor) {
  return sequelize.transaction(async (transaction) => {
    const plateType = await PlateType.findByPk(plateTypeId, { transaction })
    if (!plateType) throw ApiError.unprocessable("Plate type does not exist")
    if (!plateType.isActive) throw ApiError.unprocessable("Plate type is inactive")
    assertComplexity(plateType, complexity)

    const stageIds = stages.map((entry) => Number(entry.stageId))
    if (new Set(stageIds).size !== stageIds.length) {
      throw ApiError.unprocessable("Each stage can appear only once in a template")
    }

    const found = await ProcessStage.findAll({
      where: { id: stageIds },
      transaction,
    })
    if (found.length !== stageIds.length) {
      throw ApiError.unprocessable("One or more selected stages do not exist")
    }
    const inactive = found.find((stage) => !stage.isActive)
    if (inactive) throw ApiError.unprocessable(`Stage ${inactive.name} is inactive`)

    let template = await ProcessTemplate.findOne({
      where: { plateTypeId, complexity },
      transaction,
    })
    if (template) {
      await ProcessTemplateStage.destroy({ where: { templateId: template.id }, transaction })
      await template.update({ isActive: true }, { transaction })
    } else {
      template = await ProcessTemplate.create(
        { plateTypeId, complexity, isActive: true },
        { transaction }
      )
    }

    await ProcessTemplateStage.bulkCreate(
      stages.map((entry, index) => ({
        templateId: template.id,
        stageId: Number(entry.stageId),
        orderNo: index + 1,
        plannedHours: entry.plannedHours,
      })),
      { transaction }
    )

    await auditService.record({
      userId: actor.id,
      action: "save",
      entity: "process_template",
      entityId: template.id,
      newValue: {
        plateTypeId,
        complexity,
        stages: stages.map((entry, index) => ({
          stageId: Number(entry.stageId),
          orderNo: index + 1,
          plannedHours: entry.plannedHours,
        })),
      },
      transaction,
    })

    const saved = await ProcessTemplate.findByPk(template.id, {
      include: [plateInclude, ...stageIncludes],
      transaction,
    })
    return sortStages(saved)
  })
}

async function remove(id, actor) {
  const template = await ProcessTemplate.findByPk(id)
  if (!template) throw ApiError.notFound("Process template not found")

  await template.destroy()
  await auditService.record({
    userId: actor.id,
    action: "delete",
    entity: "process_template",
    entityId: id,
    oldValue: template,
  })
  return { id: Number(id) }
}

async function listForOptions() {
  const rows = await ProcessTemplate.findAll({
    where: { isActive: true },
    include: [
      {
        model: PlateType,
        as: "plateType",
        attributes: ["id", "dieTypeId", "name", "hasComplexity", "isActive"],
        where: { isActive: true },
        required: true,
      },
      ...stageIncludes,
    ],
    order: [[{ model: ProcessTemplateStage, as: "stages" }, "orderNo", "ASC"]],
  })
  return rows.map(sortStages)
}

module.exports = { list, get, save, remove, listForOptions }
